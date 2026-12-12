import {PowerNeededNoteComponent} from '@src/Components/Planner/Panels/Power/PowerNeededNoteComponent';
import {Component, ChangeDetectionStrategy, Signal, computed, signal} from '@angular/core';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {faAnglesDown, faAnglesUp, faChevronDown, faChevronRight, faRecycle} from '@fortawesome/free-solid-svg-icons';
import {AppTooltipDirective} from '@src/Components/Common/AppTooltipDirective';
import {InfoNoteComponent} from '@src/Components/Common/InfoNoteComponent';
import {BuiltMarkComponent} from '@src/Components/Planner/Panels/BuiltMark/BuiltMarkComponent';
import {GoToNodeButtonComponent} from '@src/Components/Planner/Panels/GoToNode/GoToNodeButtonComponent';
import {PowerDrawComponent} from '@src/Components/Common/PowerDrawComponent';
import {CollapsedSectionsService} from '@src/Components/Common/CollapsedSectionsService';
import {CollapsibleSections} from '@src/Components/Common/CollapsibleSections';
import {CollapsibleCardComponent} from '@src/Components/Common/CollapsibleCardComponent';
import {GameIconComponent} from '@src/Components/Common/GameIconComponent';
import {OverviewCardDefinition} from '@src/Components/Planner/Panels/Overview/OverviewCardDefinition';
import {ResultsTab} from '@src/Components/Planner/Panels/Results/ResultsTab';
import {ResultsTabStateService} from '@src/Components/Planner/Panels/Results/ResultsTabStateService';
import {VersionManager} from '@src/Model/Data/VersionManager';
import {BuildCostBreakdown} from '@src/Model/Planner/Breakdown/BuildCostBreakdown';
import {BuildCostRow} from '@src/Model/Planner/Breakdown/BuildCostRow';
import {FolderOverview} from '@src/Model/Planner/Breakdown/FolderOverview';
import {FolderOverviewService} from '@src/Model/Planner/Breakdown/FolderOverviewService';
import {FolderRecipeRow} from '@src/Model/Planner/Breakdown/FolderRecipeRow';
import {FolderResourceRow} from '@src/Model/Planner/Breakdown/FolderResourceRow';
import {PlanBreakdownService} from '@src/Model/Planner/Breakdown/PlanBreakdownService';
import {PowerBreakdown} from '@src/Model/Planner/Breakdown/PowerBreakdown';
import {ProductionRow} from '@src/Model/Planner/Breakdown/ProductionRow';
import {RecipeUsageRow} from '@src/Model/Planner/Breakdown/RecipeUsageRow';
import {ResourceUsageRow} from '@src/Model/Planner/Breakdown/ResourceUsageRow';
import {PlanManager} from '@src/Model/Planner/PlanManager';
import {PoolResourceStatus} from '@src/Model/Planner/Pool/PoolResourceStatus';
import {PowerDraw} from '@src/Model/Planner/PowerDraw';
import {ResourcePoolService} from '@src/Model/Planner/Pool/ResourcePoolService';
import {ResourceConversionRecipeResolver} from '@src/Model/Planner/ResourceConversionRecipeResolver';
import {SpecialClasses} from '@src/Model/Planner/SpecialClasses';
import {RateFormatter} from '@src/Model/RateFormatter';
import {ModLabelComponent} from '@src/Components/Mods/ModLabelComponent';
import {PluralPipe} from '@src/Components/Common/PluralPipe';
import {Plural} from '@src/Model/Plural';
import {FolderContentsText} from '@src/Model/Planner/FolderContentsText';
import {AppStorage} from '@src/Model/Storage/AppStorage';

@Component({
	selector: 'planner-overview',
	changeDetection: ChangeDetectionStrategy.Eager,
	templateUrl: './PlannerOverviewComponent.html',
	imports: [PowerNeededNoteComponent, AppTooltipDirective, PluralPipe, ModLabelComponent, FaIconComponent, GameIconComponent, CollapsibleCardComponent, InfoNoteComponent, PowerDrawComponent, GoToNodeButtonComponent, BuiltMarkComponent],
	styles: [`
		.overview-grid {
			container-type: inline-size;
		}
		/* Each column is its own "panel" container, so the narrow-table rules see the card's width, not the panel's. */
		.overview-col {
			flex: 0 0 100%;
			max-width: 100%;
			container-type: inline-size;
			container-name: panel;
		}
		@container (min-width: 620px) {
			.overview-col { flex: 0 0 50%; max-width: 50%; }
		}
		@container (min-width: 960px) {
			.overview-col { flex: 0 0 33.3333%; max-width: 33.3333%; }
		}
		tr.has-limit-bar { position: relative; }
		tr.has-limit-bar > td { padding-bottom: 0.6rem; }
		.limit-bar {
			position: absolute;
			left: 0;
			right: 0;
			bottom: 1px;
			height: 4px;
			background: rgba(255, 255, 255, 0.08);
			overflow: hidden;
		}
		.limit-bar > div { height: 100%; }
		tr.resource-off td:first-child { opacity: 0.5; }
		/* max-width: 0 stops the cell's content from widening the table; the name truncates instead. */
		.pool-row td { padding-top: 0.35rem; padding-bottom: 0.35rem; max-width: 0; }
		/* Too narrow for both: the amount wraps under the name rather than squeezing it. */
		.pool-head {
			display: flex;
			flex-wrap: wrap;
			align-items: center;
			column-gap: 0.5rem;
		}
		.pool-name {
			display: flex;
			align-items: center;
			gap: 0.25rem;
			flex: 1 1 auto;
			min-width: 0;
		}
		.pool-name > * { flex-shrink: 0; }
		.pool-name > .text-truncate { flex-shrink: 1; min-width: 0; }
		.pool-amount {
			display: flex;
			flex-wrap: wrap;
			justify-content: flex-end;
			column-gap: 0.25rem;
			flex: 0 1 auto;
			min-width: 0;
			margin-left: auto;
			text-align: right;
		}
		.pool-amount > span { white-space: nowrap; }
		.pool-bar {
			display: flex;
			height: 5px;
			margin-top: 4px;
			background: rgba(255, 255, 255, 0.08);
			overflow: hidden;
		}
		.pool-bar > div { height: 100%; }
		.pool-others { background: #6f8599; }
		.pool-caption {
			display: flex;
			flex-wrap: wrap;
			justify-content: space-between;
			column-gap: 8px;
			font-size: 0.75rem;
			color: #8fa3b8;
		}
.headline { font-weight: 600; color: #dfe5ec; }
		.conversion-note {
			border-top: 2px solid #5d7489;
			background: rgba(0, 0, 0, 0.15);
		}
	`],
})
export class PlannerOverviewComponent
{

	private static readonly UNUSED_RESOURCES_KEY = 'sftools.results.showUnusedResources';

	public readonly faChevronDown = faChevronDown;
	public readonly faChevronRight = faChevronRight;
	public readonly faRecycle = faRecycle;
	public readonly faAnglesDown = faAnglesDown;
	public readonly faAnglesUp = faAnglesUp;

	/** The long, less-asked lists start closed; the rest answer "what does this plan need" at a glance. */
	public readonly cards: readonly OverviewCardDefinition[] = [
		{id: 'production', title: 'Production', details: 'items', defaultOpen: true},
		{id: 'buildings', title: 'Buildings', details: 'build-cost', defaultOpen: true},
		{id: 'power', title: 'Power', details: 'power', defaultOpen: true},
		{id: 'resources', title: 'Resources used', details: null, defaultOpen: true},
		{id: 'artifacts', title: 'Sloops & shards', details: null, defaultOpen: false},
		{id: 'recipes', title: 'Recipes used', details: null, defaultOpen: false},
	];

	public readonly foldState: CollapsibleSections;

	private readonly showAllRecipesSignal = signal(false);
	public readonly showAllRecipes = this.showAllRecipesSignal.asReadonly();

	public readonly isFolderView = computed(() => this.planManager.activeFolder() !== null);

	public readonly folderOverview: Signal<FolderOverview | null> = computed(() => {
		const folder = this.planManager.activeFolder();
		return folder ? this.folderOverviewService.overview(folder) : null;
	});

	public readonly folderRecipes: Signal<FolderRecipeRow[]> = computed(() => {
		const rows = this.folderOverview()?.recipes ?? [];
		return this.showAllRecipes() ? rows : rows.filter(row => row.recipe.alternate);
	});

	public readonly outdatedPlanCount = computed(() => this.folderOverview()?.plans.filter(plan => plan.outdated && !plan.failed).length ?? 0);

	public readonly failedPlanCount = computed(() => this.folderOverview()?.plans.filter(plan => plan.failed).length ?? 0);

	public readonly folderContentsText = computed(() => {
		const folder = this.planManager.activeFolder();
		return folder ? FolderContentsText.plans(this.planManager.folderContents(folder.id)) : '';
	});

	public readonly manualPlanCount = computed(() => this.folderOverview()?.plans.filter(plan => plan.manual).length ?? 0);

	private readonly expandedRowsSignal = signal<ReadonlySet<string>>(new Set());

	public readonly hasPlan = computed(() => this.planManager.activePlan() !== null);

	public readonly resources: Signal<ResourceUsageRow[]> = computed(() =>
		this.breakdownService.resources(this.planManager.activePlan()));

	public readonly poolStatus: Signal<PoolResourceStatus[] | null> = computed(() => {
		const plan = this.planManager.activePlan();
		return plan ? this.pool.status(plan) : null;
	});

	public readonly production: Signal<ProductionRow[]> = computed(() =>
		this.breakdownService.production(this.planManager.activePlan()));

	public sinkPointsOf(rows: readonly {points: number}[]): number
	{
		return rows.reduce((sum, row) => sum + row.points, 0);
	}

	public readonly hasGraph = computed(() => (this.planManager.activePlan()?.graph?.nodes.length ?? 0) > 0);

	public readonly noRequests = computed(() => {
		const plan = this.planManager.activePlan();
		return plan !== null && plan.requests.length === 0 && !this.hasGraph();
	});

	private readonly showUnusedResourcesSignal = signal(false);
	public readonly showUnusedResources = this.showUnusedResourcesSignal.asReadonly();

	public readonly visibleResources: Signal<ResourceUsageRow[]> = computed(() =>
		this.showUnusedResources() ? this.resources() : this.resources().filter(row => !this.isUnusedResource(row)));

	public readonly visiblePoolStatus: Signal<PoolResourceStatus[] | null> = computed(() => {
		const statuses = this.poolStatus();
		return statuses === null || this.showUnusedResources()
			? statuses
			: statuses.filter(status => !this.rateFormatter.isZero(status.usedByPlan) || status.overUse);
	});

	public readonly visibleFolderResources: Signal<FolderResourceRow[]> = computed(() => {
		const rows = this.folderOverview()?.resources ?? [];
		return this.showUnusedResources() ? rows : rows.filter(row => !this.rateFormatter.isZero(row.used) || this.folderExceedsLimit(row));
	});

	public readonly unusedResourceCount = computed(() => {
		if (this.folderOverview() !== null) {
			return (this.folderOverview()?.resources ?? []).filter(row => this.rateFormatter.isZero(row.used) && !this.folderExceedsLimit(row)).length;
		}
		const statuses = this.poolStatus();
		if (statuses !== null) {
			return statuses.filter(status => this.rateFormatter.isZero(status.usedByPlan) && !status.overUse).length;
		}
		return this.resources().filter(row => this.isUnusedResource(row)).length;
	});

	public readonly usedResourceCount = computed(() => this.resources().filter(row => !this.rateFormatter.isZero(row.used)).length);

	public readonly hasFolderGraphs = computed(() =>
		this.folderOverview()?.plans.some(plan => plan.buildings > 0 || plan.production > 0) ?? false);

	public readonly buildCost: Signal<BuildCostBreakdown> = computed(() =>
		this.breakdownService.buildCost(this.planManager.activePlan()));

	public readonly buildings: Signal<BuildCostRow[]> = computed(() => this.buildCost().rows);

	public readonly power: Signal<PowerBreakdown> = computed(() =>
		this.breakdownService.power(this.planManager.activePlan()));

	public readonly headline = computed<string[]>(() => {
		if (this.isFolderView() || !this.hasGraph()) {
			return [];
		}
		const machines = this.buildCost().machines;
		const parts = [`${this.rateFormatter.amount(machines)} ${Plural.word(machines, 'building')}`];
		const consumption = this.power().consumption.average;
		if (!this.rateFormatter.isZero(consumption)) {
			parts.push(this.rateFormatter.power(consumption));
		}
		parts.push(Plural.count(this.usedResourceCount(), 'raw resource'));
		return parts;
	});

	private readonly allRecipes: Signal<RecipeUsageRow[]> = computed(() =>
		this.breakdownService.recipes(this.planManager.activePlan()));

	public readonly recipes: Signal<RecipeUsageRow[]> = computed(() =>
		this.showAllRecipes() ? this.allRecipes() : this.allRecipes().filter(row => row.recipe.alternate));

	private readonly conversionRecipeClasses: Signal<ReadonlySet<string>> = computed(() => {
		const data = this.versionManager.activeVersionData();
		return new Set(data ? this.conversions.resolve(data).map(recipe => recipe.className) : []);
	});

	public readonly conversionUsed: Signal<boolean | null> = computed(() => {
		const classes = this.conversionRecipeClasses();
		if (classes.size === 0) {
			return null;
		}
		const rows = this.folderOverview()?.recipes ?? this.allRecipes();
		return rows.some(row => classes.has(row.recipe.className));
	});

	public readonly shardIcon = computed(() =>
		this.versionManager.activeVersionData()?.iconForClassName(SpecialClasses.PowerShardItem) ?? null);
	public readonly sloopIcon = computed(() =>
		this.versionManager.activeVersionData()?.iconForClassName(SpecialClasses.SomersloopItem) ?? null);

	public constructor(
		private readonly planManager: PlanManager,
		private readonly breakdownService: PlanBreakdownService,
		private readonly versionManager: VersionManager,
		private readonly pool: ResourcePoolService,
		private readonly folderOverviewService: FolderOverviewService,
		collapsedSections: CollapsedSectionsService,
		private readonly conversions: ResourceConversionRecipeResolver,
		public readonly rateFormatter: RateFormatter,
		private readonly resultsTabs: ResultsTabStateService,
		private readonly storage: AppStorage,
	)
	{
		this.foldState = new CollapsibleSections(collapsedSections, 'overview');
		this.showUnusedResourcesSignal.set(storage.getItem(PlannerOverviewComponent.UNUSED_RESOURCES_KEY) === '1');
	}

	public isRowExpanded(key: string): boolean
	{
		return this.expandedRowsSignal().has(key);
	}

	public toggleRow(key: string): void
	{
		const keys = new Set(this.expandedRowsSignal());
		keys.has(key) ? keys.delete(key) : keys.add(key);
		this.expandedRowsSignal.set(keys);
	}

	public isCardOpen(card: OverviewCardDefinition): boolean
	{
		return this.foldState.isOpen(card.id, card.defaultOpen);
	}

	public allCardsOpen(): boolean
	{
		return this.cards.every(card => this.isCardOpen(card));
	}

	public allCardsClosed(): boolean
	{
		return this.cards.every(card => !this.isCardOpen(card));
	}

	public setAllCards(open: boolean): void
	{
		this.foldState.setMany(this.cards.map(card => card.id), open);
	}

	public openDetails(tab: ResultsTab): void
	{
		this.resultsTabs.setActiveTab(tab);
	}

	public openPlan(planId: string): void
	{
		this.planManager.setActivePlan(planId);
	}

	public folderLimitFraction(row: FolderResourceRow): number | null
	{
		if (row.limit === null || row.disabled) {
			return null;
		}
		return row.limit > 0 ? Math.min(1, row.used / row.limit) : (row.used > 0 ? 1 : 0);
	}

	/** Only a pooled cap is a folder-wide budget; a fixed cap applies per plan, so the total may exceed it legitimately. */
	public folderExceedsLimit(row: FolderResourceRow): boolean
	{
		if (row.disabled) {
			return row.used > 1e-6;
		}
		return this.folderOverview()?.resourcesMode === 'pool' && row.limit !== null && row.used - row.limit > 1e-6;
	}

	public folderNetPower(): PowerDraw
	{
		return this.folderOverview()?.netPower ?? PowerDraw.ZERO;
	}

	public isSurplus(net: PowerDraw): boolean
	{
		return net.average > 0 && !this.rateFormatter.isZero(net.average);
	}

	public poolShare(amount: number, limit: number): number
	{
		return limit > 0 ? Math.max(0, Math.min(1, amount / limit)) : 0;
	}

	public poolTooltip(status: PoolResourceStatus): string
	{
		const rate = (amount: number): string => this.rateFormatter.rate(amount, status.item);
		const left = status.available === null ? '' : `, ${rate(Math.max(0, status.available - status.usedByPlan))} left`;
		return `Shared pool ${rate(status.limit ?? 0)}: other plans use ${rate(status.usedByOthers)}, this plan ${rate(status.usedByPlan)}${left}`;
	}

	public setShowAllRecipes(showAll: boolean): void
	{
		this.showAllRecipesSignal.set(showAll);
	}

	public limitFraction(row: ResourceUsageRow): number | null
	{
		if (row.limit === null || row.disabled) {
			return null;
		}
		return row.limit > 0 ? Math.min(1, row.used / row.limit) : (row.used > 0 ? 1 : 0);
	}

	/** Over the cap by more than float noise - the solver only lands here for locked or hand-edited nodes. */
	public exceedsLimit(row: ResourceUsageRow): boolean
	{
		if (row.disabled) {
			return row.used > 1e-6;
		}
		return row.limit !== null && row.used - row.limit > 1e-6;
	}

	public limitText(row: ResourceUsageRow): string
	{
		if (row.disabled) {
			return 'turned off';
		}
		if (row.limit === null) {
			return 'no limit';
		}
		const mapTotal = this.versionManager.activeVersionData()?.worldLimits?.[row.item.className];
		return mapTotal !== undefined && Math.abs(mapTotal - row.limit) < 1e-6
			? `of ${this.rateFormatter.rate(row.limit, row.item)} on the map`
			: `of your limit ${this.rateFormatter.rate(row.limit, row.item)}`;
	}

	public toggleUnusedResources(): void
	{
		const show = !this.showUnusedResources();
		this.showUnusedResourcesSignal.set(show);
		this.storage.setItem(PlannerOverviewComponent.UNUSED_RESOURCES_KEY, show ? '1' : '0');
	}

	private isUnusedResource(row: ResourceUsageRow): boolean
	{
		return this.rateFormatter.isZero(row.used) && !this.exceedsLimit(row);
	}

	public netIsSurplus(): boolean
	{
		return this.isSurplus(this.power().net);
	}

}
