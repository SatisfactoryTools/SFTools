import {Component, OnDestroy, ChangeDetectionStrategy, Optional, Signal, computed} from '@angular/core';
import {toObservable} from '@angular/core/rxjs-interop';
import {Subscription} from 'rxjs';
import {FormsModule} from '@angular/forms';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {faDrawPolygon, faLink, faLockOpen, faMap, faRotate} from '@fortawesome/free-solid-svg-icons';
import {BsDropdownModule} from 'ngx-bootstrap/dropdown';
import {NumberInputDirective} from '@src/Components/Common/NumberInputDirective';
import {AppTooltipDirective} from '@src/Components/Common/AppTooltipDirective';
import {InfoNoteComponent} from '@src/Components/Common/InfoNoteComponent';
import {CollapsedSectionsService} from '@src/Components/Common/CollapsedSectionsService';
import {MapPanelRequests} from '@src/Components/Map/MapPanelRequests';
import {PlanHistoryService} from '@src/Components/Planner/PlanHistoryService';
import {Game} from '@src/Model/Game/Game';
import {GameLabels} from '@src/Model/Game/GameLabels';
import {GameManager} from '@src/Model/Game/GameManager';
import {ResourceAreaCalculator} from '@src/Model/Map/ResourceAreaCalculator';
import {WorldNodesManager} from '@src/Model/Map/WorldNodesManager';
import {PanelLayoutService} from '@src/Components/Planner/Panel/PanelLayoutService';
import {GameIconComponent} from '@src/Components/Common/GameIconComponent';
import {ItemRateComponent} from '@src/Components/Common/ItemRateComponent';
import {Item} from '@src/Model/Data/Entities/Item';
import {ResourceLimitRow} from '@src/Components/Planner/Panels/Calculator/Tabs/Resources/ResourceLimitRow';
import {ResourceWeightModeOption} from '@src/Components/Planner/Panels/Calculator/Tabs/Resources/ResourceWeightModeOption';
import {ResourceWeightModeOptions} from '@src/Components/Planner/Panels/Calculator/Tabs/Resources/ResourceWeightModeOptions';
import {OptimisationGoals} from '@src/Model/Planner/OptimisationGoals';
import {SettingsGroupLocks} from '@src/Model/Planner/SettingsGroupLocks';
import {Data} from '@src/Model/Data/Data';
import {VersionManager} from '@src/Model/Data/VersionManager';
import {PlanManager} from '@src/Model/Planner/PlanManager';
import {PlanSettings} from '@src/Model/Planner/PlanSettings';
import {ResourceArea} from '@src/Model/Planner/ResourceArea';
import {PoolResourceStatus} from '@src/Model/Planner/Pool/PoolResourceStatus';
import {ResourcePoolService} from '@src/Model/Planner/Pool/ResourcePoolService';
import {ResourceWeightMode} from '@src/Model/Planner/ResourceWeightMode';
import {ResourceWeightResolver} from '@src/Model/Planner/ResourceWeightResolver';
import {SpecialClasses} from '@src/Model/Planner/SpecialClasses';
import {RateFormatter} from '@src/Model/RateFormatter';
import {ModLabelComponent} from '@src/Components/Mods/ModLabelComponent';

@Component({
	selector: 'calculator-resources-tab',
	templateUrl: './CalculatorResourcesTabComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [NumberInputDirective, ModLabelComponent, FaIconComponent, FormsModule, BsDropdownModule, GameIconComponent, ItemRateComponent, AppTooltipDirective, InfoNoteComponent],
	styles: [`
		tr.resource-row { cursor: pointer; }
		tr.resource-row:hover > td { background-color: rgba(255, 255, 255, 0.04); }
		tr.resource-disabled td:not(.toggle-cell) { opacity: 0.45; }
		/* Only the weights stay editable while a map area sets the limits. */
		table.area-locked td:not(.weight-cell) { opacity: 0.45; }
		table.area-locked tr.resource-row { cursor: default; }
		table.area-locked tr.resource-row:hover > td { background-color: transparent; }
		.toggle-cell .form-check-input { display: block; margin: 0 auto; float: none; }
		/* As wide as "m³/min", so the numbers line up. */
		.unit-addon { min-width: 4.6em; justify-content: flex-start; }
		.pool-bar { height: 8px; background: #1d2833; }
		.pool-others { background: #d9a441; }
		.pool-plan { background: #5bc0de; }
		.pool-free { background: #1d2833; border: 1px solid #4e5d6c; }
		.pool-legend {
			display: inline-block;
			width: 12px;
			height: 8px;
			margin-right: 4px;
			vertical-align: middle;
		}
	`],
})
export class CalculatorResourcesTabComponent implements OnDestroy
{

	public readonly faDrawPolygon = faDrawPolygon;
	public readonly faLockOpen = faLockOpen;
	public readonly faLink = faLink;
	public readonly faMap = faMap;
	public readonly faRotate = faRotate;

	private static readonly WEIGHTS_SECTION = 'resources.weights';

	public rows: ResourceLimitRow[] = [];

	public readonly modeOptions: readonly ResourceWeightModeOption[] = ResourceWeightModeOptions.ALL;

	public readonly poolStatus: Signal<PoolResourceStatus[] | null> = computed(() => {
		const plan = this.planManager.activePlan();
		return plan ? this.pool.status(plan) : null;
	});

	public readonly folderUsage: Signal<Map<string, number> | null> = computed(() => {
		const folder = this.planManager.activeFolder();
		if (!folder || this.planManager.folderGroupMode(folder, 'resources') !== 'pool') {
			return null;
		}
		return this.pool.usageInFolder(folder.id);
	});

	/** While set, the limits are the area's: editing them by hand would leave the outline on the map lying. */
	public readonly area: Signal<ResourceArea | null> = computed(() => this.planManager.activeSettings()?.resourceArea ?? null);

	public readonly mapAvailable: Signal<boolean> = computed(() => {
		const data = this.versionManager.activeVersionData();
		return data !== null && data.mapId !== null && data.worldNodesPath !== null;
	});

	public readonly weightsEnabled: Signal<boolean>;

	/** The goal switch belongs to the optimisation group, which a folder or parent plan can lock on its own. */
	public readonly weightsLock: Signal<string | null> = computed(() => this.groupLocks.reasonOf('optimisation'));

	public readonly weightMode: Signal<ResourceWeightMode> = computed(() => {
		const settings = this.planManager.activeSettings();
		return settings ? this.weightResolver.modeOf(settings) : 'map';
	});

	public readonly weights: Signal<Record<string, number>> = computed(() => {
		const settings = this.planManager.activeSettings();
		const data = this.versionManager.activeVersionData();
		return settings && data ? this.weightResolver.resolve(settings, this.limitsInForce(), data) : {};
	});

	/** Manual weights and a switched-off goal are the plan's own choices, so they always show. */
	public readonly weightsForced: Signal<boolean> = computed(() => this.weightMode() === 'manual' || !this.weightsEnabled());

	public readonly weightsShown: Signal<boolean> = computed(() =>
		this.weightsForced() || this.collapsedSections.isOpen(CalculatorResourcesTabComponent.WEIGHTS_SECTION, false));

	public readonly weightColumn: Signal<boolean> = computed(() => this.weightsShown() && this.weightsEnabled());

	public readonly game: Signal<Game | null>;

	public readonly worldNodesLoaded: Signal<boolean> = computed(() => this.worldNodes.nodes() !== null);

	private loadedKey: string | null = null;
	private readonly subscription = new Subscription();

	public constructor(
		private readonly goals: OptimisationGoals,
		private readonly groupLocks: SettingsGroupLocks,
		private readonly planManager: PlanManager,
		private readonly versionManager: VersionManager,
		private readonly pool: ResourcePoolService,
		private readonly weightResolver: ResourceWeightResolver,
		private readonly panelLayout: PanelLayoutService,
		private readonly mapPanelRequests: MapPanelRequests,
		public readonly rateFormatter: RateFormatter,
		private readonly collapsedSections: CollapsedSectionsService,
		private readonly games: GameManager,
		private readonly gameLabels: GameLabels,
		private readonly worldNodes: WorldNodesManager,
		private readonly areaCalculator: ResourceAreaCalculator,
		@Optional() private readonly history: PlanHistoryService | null,
	)
	{
		this.weightsEnabled = goals.rawResources;
		this.game = games.activeGame;
		this.loadFrom(this.planManager.activeSettings());

		this.subscription.add(
			toObservable(computed(() => [this.planManager.activeSettings(), this.weights()] as const)).subscribe(([settings]) => {
				// Skip echoes of this tab's own sync(); anything else replaces the row drafts.
				if (this.key(settings) !== this.loadedKey) {
					this.loadFrom(settings);
				}
			}),
		);
	}

	public get manual(): boolean
	{
		return this.weightMode() === 'manual';
	}

	public toggleWeights(): void
	{
		this.collapsedSections.toggle(CalculatorResourcesTabComponent.WEIGHTS_SECTION, false);
	}

	public gameName(game: Game): string
	{
		return this.gameLabels.name(game);
	}

	public setWeightsEnabled(enabled: boolean): void
	{
		this.goals.update({rawResources: enabled});
	}

	public get modeLabel(): string
	{
		return this.modeOptions.find(option => option.mode === this.weightMode())?.label ?? '';
	}

	public iconHash(className: string): string | null
	{
		return this.versionManager.activeVersionData()?.iconForClassName(className) ?? null;
	}

	public weightText(className: string): string
	{
		return this.rateFormatter.weight(this.weights()[className] ?? 1);
	}

	public item(className: string): Item | null
	{
		return this.versionManager.activeItem(className);
	}

	public rateUnit(className: string): string
	{
		return this.rateFormatter.unit(this.item(className));
	}

	public folderUsageOf(row: ResourceLimitRow): number
	{
		return this.folderUsage()?.get(row.className) ?? 0;
	}

	public folderOverUse(row: ResourceLimitRow): boolean
	{
		const usage = this.folderUsageOf(row);
		if (!row.enabled) {
			return usage > 1e-6;
		}
		return !row.infinite && usage - row.limit > 1e-6;
	}

	public barSegments(status: PoolResourceStatus): {others: number; plan: number} | null
	{
		if (status.limit === null || status.limit <= 0) {
			return null;
		}
		const others = Math.min(100, status.usedByOthers / status.limit * 100);
		const plan = Math.min(100 - others, status.usedByPlan / status.limit * 100);
		return {others, plan};
	}

	/** Manual starts from the weights the previous mode produced. */
	public setMode(mode: ResourceWeightMode): void
	{
		const data = this.versionManager.activeVersionData();
		if (!this.planManager.activeSettings() || !data || mode === this.weightMode()) return;
		const resourceWeights = mode === 'manual' ? this.rounded(this.weights()) : undefined;
		this.planManager.patchActiveSettings({resourceWeightMode: mode, resourceWeights});
	}

	public get mapLimits(): Record<string, number> | null
	{
		return this.versionManager.activeVersionData()?.worldLimits ?? null;
	}

	public selectFromMap(): void
	{
		this.mapPanelRequests.request('draw');
		this.panelLayout.focusPanel('map');
	}

	public showArea(): void
	{
		this.mapPanelRequests.request('show');
		this.panelLayout.focusPanel('map');
	}

	public removeArea(): void
	{
		this.planManager.patchActiveSettings({resourceArea: undefined});
	}

	public setAllEnabled(enabled: boolean): void
	{
		if (this.area() !== null) return;
		this.rows.forEach(row => row.enabled = enabled);
		this.sync();
	}

	public setFromMapLimits(): void
	{
		const limits = this.mapLimits;
		if (!limits || this.area() !== null) return;
		this.applyLimits(limits);
		this.history?.note('Set the limits from every node on the map');
		this.sync();
	}

	/** One-off: the limits and geothermal generators stay as counted now, whatever happens in the game later. */
	public setFromFreeNodes(): void
	{
		const limits = this.mapLimits;
		const world = this.worldNodes.nodes();
		const data = this.versionManager.activeVersionData();
		const game = this.game();
		const settings = this.planManager.activeSettings();
		if (!limits || world === null || data === null || game === null || settings === null || this.area() !== null) return;
		const summary = this.areaCalculator.freeWorldSummary(world, data, this.games.taken());
		const free = {...limits};
		summary.limits.forEach((limit, className) => {
			if (limit !== null) {
				free[className] = limit;
			}
		});
		this.applyLimits(free);
		this.history?.note(`Set the limits from the free nodes in "${this.gameName(game)}"`);
		this.sync({geothermalGenerators: this.areaCalculator.capGeysers(settings.geothermalGenerators, summary.geysers)});
	}

	public recountArea(freeOnly: boolean): void
	{
		const settings = this.planManager.activeSettings();
		const area = this.area();
		const world = this.worldNodes.nodes();
		const data = this.versionManager.activeVersionData();
		if (settings === null || area === null || world === null || data === null) return;
		const counted = this.areaCalculator.recount(
			{...settings, resourceArea: {points: area.points, waterWells: area.waterWells, ...(freeOnly ? {freeOnly: true} : {})}},
			world,
			data,
			this.games.taken(),
		);
		const game = this.game();
		this.history?.note(freeOnly && game !== null ? `Counted the area again, only free nodes in "${this.gameName(game)}"` : 'Counted the area again, every node');
		this.planManager.updateActiveSettings(counted);
	}

	private applyLimits(limits: Record<string, number>): void
	{
		this.rows.forEach(row => {
			const limit = row.className === SpecialClasses.WaterItem ? undefined : limits[row.className];
			row.infinite = limit === undefined;
			if (limit !== undefined) {
				row.limit = limit;
			}
		});
	}

	public toggleInfinite(row: ResourceLimitRow): void
	{
		if (this.area() !== null) return;
		row.infinite = !row.infinite;
		this.sync();
	}

	public setEnabled(row: ResourceLimitRow, enabled: boolean): void
	{
		if (this.area() !== null) return;
		row.enabled = enabled;
		this.sync();
	}

	public onRowClick(row: ResourceLimitRow, event: MouseEvent): void
	{
		const target = event.target as HTMLElement;
		if (target.closest('input, button, select, a, .input-group')) {
			return;
		}
		const checkbox = (event.currentTarget as HTMLElement).querySelector<HTMLInputElement>('input[type="checkbox"]');
		if (!checkbox || checkbox.disabled) {
			return;
		}
		this.setEnabled(row, !row.enabled);
	}

	public sync(extra: Partial<PlanSettings> = {}): void
	{
		const settings = this.planManager.activeSettings();
		if (!settings) return;

		const limits: Record<string, number> = {};
		const disabled: string[] = [];
		const weights: Record<string, number> = {};
		this.rows.forEach(row => {
			if (!row.infinite) {
				limits[row.className] = Math.max(0, row.limit);
			}
			if (!row.enabled) {
				disabled.push(row.className);
			}
			weights[row.className] = isFinite(row.weight) && row.weight >= 0 ? this.weightResolver.round(row.weight) : 1;
		});
		const updated: PlanSettings = {
			...settings,
			resourceLimits: Object.keys(limits).length > 0 ? limits : undefined,
			disabledResources: disabled.length > 0 ? disabled.sort() : undefined,
			// Only manual mode stores weights; the other modes derive them.
			resourceWeights: this.manual ? weights : undefined,
			...extra,
		};
		this.loadedKey = this.key(updated);
		this.planManager.updateActiveSettings(updated);
	}

	public ngOnDestroy(): void
	{
		this.subscription.unsubscribe();
	}

	private limitsInForce(): Record<string, number>
	{
		const plan = this.planManager.activePlan();
		if (plan) {
			return this.pool.effectiveLimits(plan);
		}
		return this.planManager.activeFolder()?.settings?.resourceLimits ?? {};
	}

	private loadFrom(settings: PlanSettings | null): void
	{
		this.loadedKey = this.key(settings);
		this.rows = settings ? this.buildRows(settings, this.versionManager.activeVersionData()) : [];
	}

	private key(settings: PlanSettings | null): string | null
	{
		return settings
			? JSON.stringify([settings.resourceLimits ?? {}, settings.disabledResources ?? [], settings.resourceWeightMode ?? null, settings.resourceWeights ?? {}])
			: null;
	}

	private rounded(weights: Record<string, number>): Record<string, number>
	{
		return Object.fromEntries(Object.entries(weights).map(([className, weight]) => [className, this.weightResolver.round(weight)]));
	}

	private buildRows(settings: PlanSettings, data: Data | null): ResourceLimitRow[]
	{
		if (!data) return [];
		const limits = settings.resourceLimits ?? {};
		const disabled = new Set(settings.disabledResources ?? []);
		const weights = this.weights();

		return data.resources
			.map(className => {
				const limit = limits[className];
				return {
					className,
					name: data.searchItemByClassName(className)?.name ?? className,
					enabled: !disabled.has(className),
					limit: limit ?? 0,
					infinite: limit === undefined,
					weight: this.weightResolver.round(weights[className] ?? 1),
				};
			})
			.sort((a, b) => a.name.localeCompare(b.name));
	}

}
