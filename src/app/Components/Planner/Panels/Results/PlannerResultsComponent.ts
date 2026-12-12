import {PlanManager} from '@src/Model/Planner/PlanManager';
import {PlanSerializer} from '@src/Model/Planner/PlanSerializer';
import {Graph} from '@src/Model/Planner/Graph/Graph';
import {BulkResetKind} from '@src/Model/Planner/BulkReset/BulkResetKind';
import {PlanBulkResetter} from '@src/Model/Planner/BulkReset/PlanBulkResetter';
import {PlannerActionsService} from '@src/Components/Planner/PlannerActionsService';
import {faRotateLeft} from '@fortawesome/free-solid-svg-icons';
import {CalculationStateBannerComponent} from '@src/Components/Planner/Failure/CalculationStateBannerComponent';
import {ChangeDetectionStrategy, Component, computed, ElementRef, OnDestroy, signal, Signal, untracked, ViewChild, ViewChildren, QueryList} from '@angular/core';
import {NgTemplateOutlet} from '@angular/common';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {BsDropdownModule} from 'ngx-bootstrap/dropdown';
import {TooltipModule} from 'ngx-bootstrap/tooltip';
import {PlannerBuildCostComponent} from '@src/Components/Planner/Panels/BuildCost/PlannerBuildCostComponent';
import {PlannerItemsComponent} from '@src/Components/Planner/Panels/Items/PlannerItemsComponent';
import {PlannerOverviewComponent} from '@src/Components/Planner/Panels/Overview/PlannerOverviewComponent';
import {PlannerPowerComponent} from '@src/Components/Planner/Panels/Power/PlannerPowerComponent';
import {FolderPlansComponent} from '@src/Components/Planner/Panels/Results/FolderPlans/FolderPlansComponent';
import {ResultsTab} from '@src/Components/Planner/Panels/Results/ResultsTab';
import {ResultsTabDefinition} from '@src/Components/Planner/Panels/Results/ResultsTabDefinition';
import {ResultsTabDefinitions} from '@src/Components/Planner/Panels/Results/ResultsTabDefinitions';
import {ResultsTabStateService} from '@src/Components/Planner/Panels/Results/ResultsTabStateService';
import {TabStripWidth} from '@src/Components/Planner/Panel/TabStripWidth';
import {HotkeyService} from '@src/Model/Hotkeys/HotkeyService';

@Component({
	selector: 'planner-results',
	changeDetection: ChangeDetectionStrategy.Eager,
	templateUrl: './PlannerResultsComponent.html',
	imports: [CalculationStateBannerComponent, FaIconComponent, TooltipModule, BsDropdownModule, NgTemplateOutlet, PlannerOverviewComponent, PlannerPowerComponent, PlannerItemsComponent, PlannerBuildCostComponent, FolderPlansComponent],
	styles: [`
		:host {
			display: block;
		}
		.results-tabs-wrap {
			position: sticky;
			top: 0;
			z-index: 5;
			background: #213040;
			padding: 8px 8px 0;
		}
		.results-tabs {
			flex-wrap: nowrap;
		}
		.results-tabs.labelled .nav-link {
			flex-direction: column;
			gap: 2px;
			padding: 4px 10px 3px;
			font-size: 0.75rem;
			line-height: 1.1;
		}
		.results-stale { opacity: 0.55; }
		.results-resets { display: flex; justify-content: flex-end; padding: 4px 8px 0; font-size: 0.875rem; }
		/* Anchored right so it grows to the left, where overflow never makes the panel scroll sideways. */
		.tab-measure {
			position: absolute;
			top: -9999px;
			right: 0;
			width: max-content;
			visibility: hidden;
			pointer-events: none;
		}
	`],
})
export class PlannerResultsComponent implements OnDestroy
{

	private static nextId = 0;

	private readonly idPrefix = `results-tabs-${PlannerResultsComponent.nextId++}`;
	public readonly tabPanelId = `${this.idPrefix}-panel`;

	private static readonly PLAN_TABS: readonly ResultsTabDefinition[] = ResultsTabDefinitions.ALL
		.filter(tab => !ResultsTabDefinitions.FOLDER_ONLY.includes(tab.id));

	public get tabs(): readonly ResultsTabDefinition[]
	{
		return this.planManager.activeFolder() !== null ? ResultsTabDefinitions.ALL : PlannerResultsComponent.PLAN_TABS;
	}

	public readonly activeDefinition: Signal<ResultsTabDefinition> = computed(() =>
		this.tabs.find(tab => tab.id === this.tabState.activeTab()) ?? this.tabs[0]);

	/** Muted while the figures are not the current result. */
	public readonly stale = computed(() => {
		const plan = this.planManager.activePlan();
		return plan !== null && (plan.metadata.calculationFailure !== undefined || (plan.metadata.recalculationNeeded ?? false));
	});

	public readonly faRotateLeft = faRotateLeft;

	/** Plan-wide resets with how many nodes each would touch; only those that would change something. */
	public readonly resetItems = computed<{kind: BulkResetKind; label: string}[]>(() => {
		const plan = this.planManager.activePlan();
		if (plan === null || plan.graph === null || plan.graph.nodes.length === 0 || this.planManager.activePlanReadOnly()
			|| plan.metadata.calculationFailure !== undefined) {
			return [];
		}
		let graph: Graph;
		try {
			graph = this.serializer.reviveGraph(plan.graph);
		} catch {
			return [];
		}
		const counts = this.bulkResetter.counts(graph, plan.settings);
		return (Object.keys(PlanBulkResetter.LABELS) as BulkResetKind[])
			.filter(kind => counts[kind] > 0)
			.map(kind => ({kind, label: `${PlanBulkResetter.LABELS[kind]} (${counts[kind]})`}));
	});

	private readonly menuModeSignal = signal(false);
	public readonly menuMode = this.menuModeSignal.asReadonly();

	private readonly allLabelsSignal = signal(false);
	public readonly allLabels = this.allLabelsSignal.asReadonly();

	private resizeObserver: ResizeObserver | null = null;
	private wrapElement: HTMLElement | null = null;
	private measureElements: HTMLElement[] = [];
	private readonly stripWidth = new TabStripWidth();

	public constructor(
		public readonly tabState: ResultsTabStateService,
		private readonly hotkeys: HotkeyService,
		private readonly planManager: PlanManager,
		private readonly serializer: PlanSerializer,
		private readonly bulkResetter: PlanBulkResetter,
		private readonly actions: PlannerActionsService,
	)
	{
	}

	public reset(kind: BulkResetKind): void
	{
		this.actions.requestBulkReset(kind);
	}

	@ViewChild('tabsWrap')
	private set tabsWrap(element: ElementRef<HTMLElement> | undefined)
	{
		this.wrapElement = element?.nativeElement ?? null;
		this.observe();
	}

	@ViewChildren('measureWrap')
	private set measures(elements: QueryList<ElementRef<HTMLElement>>)
	{
		this.measureElements = elements.map(element => element.nativeElement);
		this.observe();
	}

	public ngOnDestroy(): void
	{
		this.resizeObserver?.disconnect();
	}

	public tabElementId(tab: ResultsTab): string
	{
		return `${this.idPrefix}-${tab}`;
	}

	public onTabKeydown(event: KeyboardEvent): void
	{
		const index = this.tabs.findIndex(tab => tab.id === this.tabState.activeTab());
		let next: number;
		switch (event.key) {
			case 'ArrowRight':
				next = (index + 1) % this.tabs.length;
				break;
			case 'ArrowLeft':
				next = (index - 1 + this.tabs.length) % this.tabs.length;
				break;
			case 'Home':
				next = 0;
				break;
			case 'End':
				next = this.tabs.length - 1;
				break;
			default:
				return;
		}
		event.preventDefault();
		this.setTab(this.tabs[next].id);
		document.getElementById(this.tabElementId(this.tabs[next].id))?.focus();
	}

	public setTab(tab: ResultsTab): void
	{
		this.tabState.setActiveTab(tab);
	}

	public tooltipOf(tab: ResultsTabDefinition): string
	{
		return tab.label + this.hotkeys.suffix(tab.hotkey ?? undefined);
	}

	private observe(): void
	{
		this.resizeObserver?.disconnect();
		this.resizeObserver = null;
		if (this.wrapElement === null || this.measureElements.length !== 3 || typeof ResizeObserver === 'undefined') {
			return;
		}
		// Firefox has fired this while a computed was mid-evaluation, where the signal write throws NG0600.
		this.resizeObserver = new ResizeObserver(() => untracked(() => this.updateMode()));
		this.resizeObserver.observe(this.wrapElement);
		this.measureElements.forEach(element => this.resizeObserver?.observe(element));
		this.updateMode();
	}

	private updateMode(): void
	{
		const wrap = this.wrapElement;
		const [plain, active, labelled] = this.measureElements.map(element => element.querySelector('ul'));
		if (wrap === null || !plain || !active || !labelled) {
			return;
		}
		const style = getComputedStyle(wrap);
		const available = wrap.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) - 2;
		this.allLabelsSignal.set(labelled.scrollWidth <= available);
		this.menuModeSignal.set(this.stripWidth.widest(plain, active) > available);
	}

}
