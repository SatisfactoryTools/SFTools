import {Component, OnDestroy, ChangeDetectionStrategy, ElementRef, Injector, QueryList, ViewChildren, afterNextRender, computed} from '@angular/core';
import {RequestRateFocus} from '@src/Components/Planner/Panels/Calculator/Tabs/Production/RequestRateFocus';
import {toObservable} from '@angular/core/rxjs-interop';
import {Subscription} from 'rxjs';
import {FormsModule} from '@angular/forms';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {faBook, faXmark} from '@fortawesome/free-solid-svg-icons';
import {CodexPanelLinkDirective} from '@src/Components/Planner/CodexPanelLinkDirective';
import {NumberInputDirective} from '@src/Components/Common/NumberInputDirective';
import {AppTooltipDirective} from '@src/Components/Common/AppTooltipDirective';
import {CalculatorTabStateService} from '@src/Components/Planner/Panels/Calculator/CalculatorTabStateService';
import {InfoNoteComponent} from '@src/Components/Common/InfoNoteComponent';
import {ItemPickerComponent} from '@src/Components/Common/ItemPickerComponent';
import {ItemPickerOption} from '@src/Components/Common/ItemPickerOption';
import {Item} from '@src/Model/Data/Entities/Item';
import {MakeableItemsResolver} from '@src/Model/Planner/MakeableItemsResolver';
import {MaximiseCategory} from '@src/Model/Planner/Solver/Request/MaximiseCategory';
import {Plan} from '@src/Model/Planner/Plan';
import {PlanManager} from '@src/Model/Planner/PlanManager';
import {PowerUnit} from '@src/Model/Planner/PowerUnit';
import {ProductionRequest} from '@src/Model/Planner/ProductionRequest';
import {ProductionRequestMode} from '@src/Model/Planner/ProductionRequestMode';
import {RateFormatter} from '@src/Model/RateFormatter';
import {SpecialClasses} from '@src/Model/Planner/SpecialClasses';
import {VersionManager} from '@src/Model/Data/VersionManager';

@Component({
	selector: 'calculator-production-tab',
	templateUrl: './CalculatorProductionTabComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	styles: [`
		.goal-cell {
			display: flex;
			gap: 6px;
		}
		.goal-select {
			flex: 0 0 auto;
			width: auto;
		}
		.goal-amount {
			flex: 1 1 140px;
			min-width: 0;
		}
		@container panel (max-width: 520px) {
			.goal-cell { flex-wrap: wrap; }
		}
	`],
	imports: [AppTooltipDirective, CodexPanelLinkDirective, FormsModule, FaIconComponent, ItemPickerComponent, InfoNoteComponent, NumberInputDirective],
})
export class CalculatorProductionTabComponent implements OnDestroy
{

	public readonly faXmark = faXmark;
	public readonly faBook = faBook;
	public readonly powerTargetClass = SpecialClasses.PowerTarget;
	public readonly sinkPointsTargetClass = SpecialClasses.SinkPointsTarget;

	public rows: ProductionRequest[] = [];

	@ViewChildren(ItemPickerComponent) private pickers?: QueryList<ItemPickerComponent>;

	private loadedPlanId: string | null = null;
	private loadedRequests: string | null = null;
	private readonly subscription = new Subscription();

	/** The parent plan this subplan's size follows, if any of its nodes there follows it. */
	public readonly followedParent = computed<Plan | null>(() => {
		const plan = this.planManager.activePlan();
		if (!plan?.parentPlanId || this.planManager.activePlanReadOnly()) {
			return null;
		}
		const parent = this.planManager.findPlan(plan.parentPlanId);
		const follows = (parent?.graph?.nodes ?? []).some(node => {
			// Read structurally: the graph may still be raw JSON.
			const raw = node as unknown as {type?: string; subplanId?: string; sizing?: string};
			return raw.type === 'subplan' && raw.subplanId === plan.id && (raw.sizing ?? 'follows') === 'follows';
		});
		return follows ? parent : null;
	});

	public constructor(
		public readonly planManager: PlanManager,
		private readonly versionManager: VersionManager,
		private readonly rateFormatter: RateFormatter,
		private readonly makeableItems: MakeableItemsResolver,
		private readonly calculatorTabs: CalculatorTabStateService,
		private readonly rateFocus: RequestRateFocus,
		private readonly host: ElementRef<HTMLElement>,
		private readonly injector: Injector,
	)
	{
		const initial = this.planManager.activePlan();
		if (initial) {
			this.loadedPlanId = initial.id;
			this.loadRows(initial);
		}
		const focusItem = this.rateFocus.take();
		if (focusItem !== null) {
			this.focusRate(this.rows.findIndex(row => row.itemClassName === focusItem));
		}

		this.subscription.add(
			toObservable(this.planManager.activePlan).subscribe(plan => {
				// Skip echoes of this tab's own sync(); anything else replaces the row drafts.
				if (!plan || (plan.id === this.loadedPlanId && JSON.stringify(plan.requests) === this.loadedRequests)) return;
				this.loadedPlanId = plan.id;
				this.loadRows(plan);
			}),
		);
	}

	public hasCodexPage(row: ProductionRequest): boolean
	{
		return row.itemClassName !== '' && this.versionManager.activeItem(row.itemClassName) !== null;
	}

	private loadRows(plan: Plan): void
	{
		this.loadedRequests = JSON.stringify(plan.requests);
		this.rows = plan.requests.length > 0
			? plan.requests.map(r => ({...r}))
			: [this.blankRow()];
	}

	private blankRow(): ProductionRequest
	{
		return {itemClassName: '', ratePerMinute: 10};
	}

	public get availableItems(): Item[]
	{
		return [...(this.versionManager.activeVersionData()?.getAutomatableItems() ?? [])].sort((a, b) => a.name.localeCompare(b.name));
	}

	public get itemOptions(): ItemPickerOption[]
	{
		const data = this.versionManager.activeVersionData();
		return [
			{value: this.powerTargetClass, label: 'Power (generators)', iconHash: null},
			{
				value: this.sinkPointsTargetClass,
				label: 'Sink points (AWESOME Sink)',
				iconHash: data?.iconForClassName(SpecialClasses.SinkCouponItem) ?? null,
			},
			...this.makeableItems.applyToActivePlan(
				this.availableItems.map(item => ({value: item.className, label: item.name, iconHash: item.icon})),
			),
		];
	}

	public onItemChange(row: ProductionRequest, value: string): void
	{
		const picked = row.itemClassName === '' && value !== '';
		row.itemClassName = value;
		if (value !== this.powerTargetClass) {
			row.powerUnit = undefined;
		}
		this.sync();
		if (picked) {
			this.focusRate(this.rows.indexOf(row));
		}
	}

	/** Not on touch screens: the keyboard would pop up over the result that was just calculated. */
	private focusRate(index: number): void
	{
		if (index < 0 || window.matchMedia('(pointer: coarse)').matches) {
			return;
		}
		afterNextRender({
			write: () => {
				const input = this.host.nativeElement.querySelectorAll<HTMLInputElement>('input[data-rate-input]')[index];
				input?.focus();
				input?.select();
			},
		}, {injector: this.injector});
	}

	public modeOf(row: ProductionRequest): ProductionRequestMode
	{
		return row.mode ?? 'rate';
	}

	/** Omitting the default keeps requests saved before maximise existed byte-identical. */
	public setMode(row: ProductionRequest, mode: ProductionRequestMode): void
	{
		row.mode = mode === 'rate' ? undefined : mode;
		this.sync();
	}

	public powerRateOf(row: ProductionRequest): number | null
	{
		// null passes through so a cleared input stays empty mid-edit.
		return row.ratePerMinute == null ? null : row.ratePerMinute / this.powerScale(row.powerUnit);
	}

	public setPowerRate(row: ProductionRequest, value: number | null): void
	{
		// Rounding kills float artifacts like 0.1 GW -> 100.00000000000001 MW.
		row.ratePerMinute = (value == null ? value : Math.round(value * this.powerScale(row.powerUnit) * 1e6) / 1e6) as number;
		this.sync();
	}

	/** Omitting the MW default keeps requests saved before units existed byte-identical. */
	public setPowerUnit(row: ProductionRequest, unit: PowerUnit): void
	{
		row.powerUnit = unit === 'MW' ? undefined : unit;
		this.sync();
	}

	private powerScale(unit: PowerUnit | undefined): number
	{
		switch (unit) {
			case 'GW': return 1000;
			case 'TW': return 1000000;
			default: return 1;
		}
	}

	public maximiseDisabled(row: ProductionRequest): boolean
	{
		const active = this.maximisedCategory();
		return active !== null && active !== this.categoryOf(row.itemClassName) && this.modeOf(row) !== 'maximise';
	}

	public achievedFor(row: ProductionRequest): string | null
	{
		const achieved = this.planManager.activePlan()?.metadata?.achievedMaximums?.[row.itemClassName];
		if (achieved === undefined) {
			return null;
		}
		if (row.itemClassName === this.powerTargetClass) {
			return this.rateFormatter.power(achieved);
		}
		if (row.itemClassName === this.sinkPointsTargetClass) {
			return `${this.rateFormatter.amount(achieved)} points/min`;
		}
		const item = this.versionManager.activeItem(row.itemClassName);
		return this.rateFormatter.rate(achieved, item);
	}

	/** Maximising against the whole map's nodes gives huge factories; the user most likely has far less. */
	public showMapLimitsNote(): boolean
	{
		const settings = this.planManager.activeSettings();
		const world = this.versionManager.activeVersionData()?.worldLimits ?? null;
		const limits = settings?.resourceLimits;
		if (!settings || world === null || limits === undefined || settings.resourceArea !== undefined
			|| !this.rows.some(row => this.modeOf(row) === 'maximise' && row.itemClassName !== '')) {
			return false;
		}
		const disabled = new Set(settings.disabledResources ?? []);
		const resources = Object.keys(world).filter(className =>
			className !== SpecialClasses.WaterItem && !disabled.has(className) && (limits[className] ?? 1) > 0);
		return resources.length > 0
			&& resources.every(className => limits[className] !== undefined && limits[className] >= world[className] - 1e-6);
	}

	public openResources(): void
	{
		this.calculatorTabs.setActiveTab('resources');
	}

	public get showSloopWarning(): boolean
	{
		return this.rows.some(row => this.modeOf(row) === 'maximise')
			&& (this.planManager.activeSettings()?.maxSloops ?? 0) > 0;
	}

	private maximisedCategory(): MaximiseCategory | null
	{
		const row = this.rows.find(r => this.modeOf(r) === 'maximise' && r.itemClassName !== '');
		return row === undefined ? null : this.categoryOf(row.itemClassName);
	}

	private categoryOf(itemClassName: string): MaximiseCategory
	{
		if (itemClassName === this.powerTargetClass) {
			return 'power';
		}
		if (itemClassName === this.sinkPointsTargetClass) {
			return 'sinkPoints';
		}
		return 'items';
	}

	public rateUnit(itemClassName: string): string
	{
		if (itemClassName === this.powerTargetClass) {
			return 'MW';
		}
		if (itemClassName === this.sinkPointsTargetClass) {
			return 'points/min';
		}
		const item = itemClassName
			? this.versionManager.activeItem(itemClassName)
			: null;
		return this.rateFormatter.unit(item);
	}

	public addRow(): void
	{
		this.rows.push(this.blankRow());
		this.sync();
		if (!window.matchMedia('(pointer: coarse)').matches) {
			// After the click has finished bubbling: the menu's outside-click listener would otherwise catch this same click and close it.
			setTimeout(() => this.pickers?.last?.open());
			return;
		}
		// Touch screens get plain focus: an open search would pop up the keyboard.
		afterNextRender({
			write: () => {
				const pickers = this.host.nativeElement.querySelectorAll<HTMLElement>('item-picker button[dropdowntoggle]');
				pickers[pickers.length - 1]?.focus();
			},
		}, {injector: this.injector});
	}

	public removeRow(index: number): void
	{
		this.rows.splice(index, 1);
		// Always keep one blank row ready, so "Add Item" stays optional.
		if (this.rows.length === 0) {
			this.rows.push(this.blankRow());
		}
		this.sync();
	}

	public sync(): void
	{
		const plan = this.planManager.activePlan();
		if (plan) {
			this.loadedRequests = JSON.stringify(this.rows);
			this.planManager.setRequests(plan.id, this.rows);
		}
	}

	public ngOnDestroy(): void
	{
		this.subscription.unsubscribe();
	}

}
