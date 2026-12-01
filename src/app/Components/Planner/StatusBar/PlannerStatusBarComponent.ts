import {AfterViewInit, Component, computed, ElementRef, OnDestroy, signal, ChangeDetectionStrategy, Signal, untracked, ViewChild} from '@angular/core';
import {NgTemplateOutlet} from '@angular/common';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {faBolt, faCaretUp, faChartSimple, faDiagramProject, faIndustry, faLayerGroup, faMapLocationDot, faTriangleExclamation} from '@fortawesome/free-solid-svg-icons';
import {BsDropdownModule} from 'ngx-bootstrap/dropdown';
import {AppTooltipDirective} from '@src/Components/Common/AppTooltipDirective';
import {GameIconComponent} from '@src/Components/Common/GameIconComponent';
import {PlannerActionsService} from '@src/Components/Planner/PlannerActionsService';
import {PlannerGraphService} from '@src/Components/Planner/PlannerGraphService';
import {BuildCostBreakdown} from '@src/Model/Planner/Breakdown/BuildCostBreakdown';
import {PlanBreakdownService} from '@src/Model/Planner/Breakdown/PlanBreakdownService';
import {SubplanBuildCounter} from '@src/Model/Planner/SubplanBuildCounter';
import {PowerBreakdown} from '@src/Model/Planner/Breakdown/PowerBreakdown';
import {GraphWarningEntry} from '@src/Model/Planner/Graph/GraphWarningEntry';
import {GraphWarningKind} from '@src/Model/Planner/Graph/GraphWarningKind';
import {MapPanelRequests} from '@src/Components/Map/MapPanelRequests';
import {PanelLayoutService} from '@src/Components/Planner/Panel/PanelLayoutService';
import {PlanManager} from '@src/Model/Planner/PlanManager';
import {PowerDraw} from '@src/Model/Planner/PowerDraw';
import {PoolResourceStatus} from '@src/Model/Planner/Pool/PoolResourceStatus';
import {ResourcePoolService} from '@src/Model/Planner/Pool/ResourcePoolService';
import {RateFormatter} from '@src/Model/RateFormatter';
import {SpecialClasses} from '@src/Model/Planner/SpecialClasses';
import {VersionManager} from '@src/Model/Data/VersionManager';
import {StatusBarLayout} from '@src/Components/Planner/StatusBar/StatusBarLayout';
import {StatusBarStatsMode} from '@src/Components/Planner/StatusBar/StatusBarStatsMode';
import {WarningKindFilter} from '@src/Components/Planner/StatusBar/WarningKindFilter';
import {ModLabelComponent} from '@src/Components/Mods/ModLabelComponent';

@Component({
	selector: 'planner-status-bar',
	templateUrl: './PlannerStatusBarComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [ModLabelComponent, FaIconComponent, BsDropdownModule, GameIconComponent, AppTooltipDirective, NgTemplateOutlet],
	styles: [`
		:host {
			display: flex;
			align-items: center;
			gap: 16px;
			width: 100%;
			height: 100%;
			min-width: 0;
			padding: 0 16px;
			overflow: hidden;
			background: #1b2834;
			border-top: 1px solid #34475a;
			font-size: 1rem;
			color: #9fb0c0;
			user-select: none;
			container-type: inline-size;
		}
		.stats {
			display: inline-flex;
			align-items: center;
			gap: 16px;
			flex-shrink: 0;
		}
		.stat { white-space: nowrap; flex-shrink: 0; }
		.stat b { color: #dfe5ec; font-weight: 600; }
		.stat-icon { opacity: 0.8; margin-right: 4px; }
		.range { margin-left: 4px; font-size: 0.8em; color: #6f8599; }
		b.production { color: #7bc98a; }
		b.deficit { color: #e0b56a; }
		.summary-toggle {
			display: inline-flex;
			align-items: center;
			gap: 4px;
			background: rgba(255, 255, 255, 0.05);
			border: 1px solid #34475a;
			padding: 1px 8px;
			color: #9fb0c0;
			white-space: nowrap;
		}
		.summary-toggle b { color: #dfe5ec; font-weight: 600; }
		.summary-toggle:hover { background: rgba(255, 255, 255, 0.1); color: #dfe5ec; }
		.summary-toggle .caret { font-size: 0.75em; opacity: 0.7; }
		/* Rendered into the body (container="body"), so addressed by class only. */
		.summary-menu { padding: 0; min-width: 240px; }
		.summary-head {
			padding: 6px 10px;
			font-weight: 600;
			color: #dfe5ec;
			border-bottom: 1px solid #34475a;
		}
		.summary-table { width: 100%; margin: 4px 0; }
		.summary-table th, .summary-table td { padding: 3px 10px; white-space: nowrap; }
		.summary-table th { font-weight: 400; color: #9fb0c0; }
		.summary-table td { text-align: right; }
		.summary-table b { color: #dfe5ec; font-weight: 600; }
		.measure {
			position: absolute;
			top: -9999px;
			left: 0;
			display: inline-flex;
			align-items: center;
			gap: 16px;
			width: max-content;
			visibility: hidden;
			pointer-events: none;
		}
		.right-measure { gap: 14px; }
		.state-wrap { display: inline-flex; min-width: 0; }
		.state-wrap.no-text .state-text { display: none; }
		.state-wrap.no-text .dot { margin-right: 0; }
		.right {
			margin-left: auto;
			display: inline-flex;
			align-items: center;
			gap: 14px;
			min-width: 0;
			flex-shrink: 1;
		}
		.state {
			display: inline-flex;
			align-items: center;
			min-width: 0;
			white-space: nowrap;
		}
		.state-text { overflow: hidden; text-overflow: ellipsis; }
		.state .dot {
			display: inline-block;
			flex-shrink: 0;
			width: 7px;
			height: 7px;
			border-radius: 50%;
			margin-right: 5px;
			vertical-align: middle;
		}
		.state-solved { color: #7bc98a; }
		.state-solved .dot { background: #4f9d69; }
		.state-modified { color: #e0b56a; }
		.state-modified .dot { background: #c9962e; }
		.state-busy { color: #d0a45e; }
		.state-busy .dot { background: #d0a45e; }
		.state-error { color: #e58a72; }
		.state-error .dot { background: #d4663f; }
		.state-idle .dot { background: #4a5d71; }
		.warnings-toggle {
			display: inline-flex;
			align-items: center;
			gap: 6px;
			background: rgba(224, 181, 106, 0.12);
			border: 1px solid rgba(224, 181, 106, 0.35);
			padding: 1px 10px;
			font-size: 0.95rem;
			font-weight: 600;
			line-height: 1.4;
			color: #e0b56a;
			cursor: pointer;
		}
		.warnings-toggle:hover { background: rgba(224, 181, 106, 0.2); color: #f0cd8b; }
		.spot-toggle {
			display: inline-flex;
			align-items: center;
			gap: 6px;
			background: rgba(93, 156, 236, 0.12);
			border: 1px solid rgba(93, 156, 236, 0.35);
			padding: 1px 10px;
			color: #a9c8ef;
			white-space: nowrap;
		}
		.spot-toggle:hover { background: rgba(93, 156, 236, 0.2); color: #cfe0f6; }

		/* Rendered into the body (container="body"), so everything is addressed by class - no :host descendants. */
		.warnings-menu {
			width: min(440px, calc(100vw - 24px));
			padding: 0;
			overflow: hidden;
			background: #151e26;
			border: 1px solid #2b3a48;
			box-shadow: 0 12px 32px rgba(0, 0, 0, 0.55);
		}
		.warnings-head {
			display: flex;
			align-items: center;
			gap: 8px;
			padding: 10px 12px;
			background: #1b2631;
			border-bottom: 1px solid #2b3a48;
			color: #e0b56a;
		}
		.warnings-title { flex: 1; font-weight: 600; color: #dfe5ec; }
		.warnings-total {
			min-width: 24px;
			padding: 0 7px;
			background: rgba(224, 181, 106, 0.18);
			text-align: center;
			font-weight: 600;
		}
		.warnings-kinds {
			display: flex;
			flex-wrap: wrap;
			gap: 6px;
			padding: 8px 12px;
			border-bottom: 1px solid #222e3a;
		}
		.kind-chip {
			display: inline-flex;
			align-items: center;
			gap: 5px;
			padding: 2px 9px;
			border: 1px solid #33475a;
			background: transparent;
			font-size: 0.8rem;
			line-height: 1.5;
			color: #9fb4c8;
			cursor: pointer;
		}
		.kind-chip b { color: #dfe5ec; font-weight: 600; }
		.kind-chip:hover { background: #1f2b36; color: #dfe5ec; }
		.kind-chip.active { background: #2a3947; border-color: #4a647c; color: #dfe5ec; }
		.warnings-list {
			max-height: min(52vh, 420px);
			overflow-y: auto;
			overscroll-behavior: contain;
			padding: 6px;
		}
		.warning-group {
			display: block;
			width: 100%;
			margin-bottom: 4px;
			padding: 6px;
			border: 1px solid transparent;
			background: #1a2530;
			text-align: left;
			color: inherit;
		}
		.warning-group:last-child { margin-bottom: 0; }
		.group-button { cursor: pointer; }
		.group-button:hover { background: #22303d; border-color: #384c5e; }
		.group-head {
			display: flex;
			align-items: center;
			gap: 7px;
			padding: 0 2px 5px;
		}
		.group-icon { color: #8fa9c2; }
		.group-name {
			flex: 1;
			min-width: 0;
			overflow: hidden;
			text-overflow: ellipsis;
			white-space: nowrap;
			font-size: 0.95rem;
			font-weight: 600;
			color: #dfe5ec;
		}
		.group-count {
			flex-shrink: 0;
			min-width: 20px;
			padding: 0 6px;
			background: #2a3947;
			font-size: 0.75rem;
			text-align: center;
			color: #9fb4c8;
		}
		.warning-row {
			display: flex;
			align-items: center;
			gap: 8px;
			padding: 4px 6px;
			margin-top: 2px;
			border-left: 3px solid #4a647c;
			border-radius: 0 4px 4px 0;
			background: #141d25;
		}
		.row-icon { flex-shrink: 0; width: 24px; text-align: center; }
		.row-icon-fa { color: #8fa9c2; }
		.row-body { flex: 1; min-width: 0; display: flex; flex-direction: column; }
		.row-title {
			overflow: hidden;
			text-overflow: ellipsis;
			white-space: nowrap;
			font-size: 0.9rem;
			color: #dfe5ec;
		}
		.row-text { font-size: 0.8rem; line-height: 1.35; color: #9fb0c0; }
		.row-kind {
			flex-shrink: 0;
			align-self: center;
			font-size: 0.7rem;
			text-transform: uppercase;
			letter-spacing: 0.04em;
			white-space: nowrap;
			color: #7d92a5;
		}
		.warning-row.kind-input, .warning-row.kind-output, .warning-row.kind-pool { border-left-color: #d4663f; }
		.warning-row.kind-input .row-kind, .warning-row.kind-output .row-kind, .warning-row.kind-pool .row-kind { color: #e58a72; }
		.warning-row.kind-capacity { border-left-color: #c9962e; }
		.warning-row.kind-capacity .row-kind { color: #e0b56a; }
		.warning-row.kind-surplus { border-left-color: #4a6a8c; }
		.warning-row.kind-surplus .row-kind { color: #8fa9c2; }
		.warnings-hint {
			padding: 2px 8px 8px;
			font-size: 0.8rem;
			color: #9fb0c0;
		}
		@media (max-width: 480px) {
			.row-kind { display: none; }
		}
	`],
})
export class PlannerStatusBarComponent implements AfterViewInit, OnDestroy
{

	/** Fullest first; the bar shows the first one that fits. */
	private static readonly LAYOUTS: readonly StatusBarLayout[] = [
		{stats: 'full', spotLabel: true, stateText: true},
		{stats: 'compact', spotLabel: true, stateText: true},
		{stats: 'compact', spotLabel: false, stateText: true},
		{stats: 'compact', spotLabel: false, stateText: false},
		{stats: 'summary', spotLabel: false, stateText: false},
		{stats: 'menu', spotLabel: false, stateText: false},
	];
	private static readonly GAP = 16;

	public readonly faCaretUp = faCaretUp;
	public readonly faChartSimple = faChartSimple;

	private readonly layoutSignal = signal<StatusBarLayout>(PlannerStatusBarComponent.LAYOUTS[0]);
	public readonly statsMode: Signal<StatusBarStatsMode> = computed(() => this.layoutSignal().stats);
	public readonly spotLabel: Signal<boolean> = computed(() => this.layoutSignal().spotLabel);
	public readonly stateText: Signal<boolean> = computed(() => this.layoutSignal().stateText);

	@ViewChild('measureFull') private measureFull?: ElementRef<HTMLElement>;
	@ViewChild('measureCompact') private measureCompact?: ElementRef<HTMLElement>;
	@ViewChild('measureSummary') private measureSummary?: ElementRef<HTMLElement>;
	@ViewChild('measureMenu') private measureMenu?: ElementRef<HTMLElement>;
	@ViewChild('measureRightFull') private measureRightFull?: ElementRef<HTMLElement>;
	@ViewChild('measureRightIcon') private measureRightIcon?: ElementRef<HTMLElement>;
	@ViewChild('measureRightMin') private measureRightMin?: ElementRef<HTMLElement>;

	private resizeObserver: ResizeObserver | null = null;

	public readonly faTriangleExclamation = faTriangleExclamation;
	public readonly faBolt = faBolt;
	public readonly faIndustry = faIndustry;
	public readonly faLayerGroup = faLayerGroup;
	public readonly faMapLocationDot = faMapLocationDot;

	public readonly mapAvailable = computed(() => {
		const data = this.versionManager.activeVersionData();
		return data !== null && data.mapId !== null && data.worldNodesPath !== null;
	});
	public readonly faDiagramProject = faDiagramProject;

	private readonly power: Signal<PowerBreakdown> = computed(() =>
		this.breakdownService.power(this.planManager.activePlan()));

	private readonly buildCost: Signal<BuildCostBreakdown> = computed(() =>
		this.breakdownService.buildCost(this.planManager.activePlan()));

	public readonly buildings = computed(() => this.buildCost().machines);

	public readonly builtBuildings = computed(() => this.buildCost().builtMachines);

	public readonly powerText = computed(() => {
		const consumption = this.power().consumption.average;
		if (this.rateFormatter.isZero(consumption) && !this.hasProduction()) {
			return '-';
		}
		return this.rateFormatter.power(consumption);
	});

	public readonly powerRangeText = computed(() => this.rangeText(this.power().consumption));

	public readonly netRangeText = computed(() => this.rangeText(this.power().net));

	public readonly hasProduction = computed(() => !this.rateFormatter.isZero(this.power().production));

	public readonly productionText = computed(() => this.rateFormatter.power(this.power().production));

	public readonly net = computed(() => this.power().net.average);

	public readonly netIsSurplus = computed(() => this.net() > 0 && !this.rateFormatter.isZero(this.net()));

	public readonly netText = computed(() => {
		const net = this.net();
		if (this.rateFormatter.isZero(net)) {
			return this.rateFormatter.power(0);
		}
		return net > 0 ? `+${this.rateFormatter.power(net)}` : `-${this.rateFormatter.power(-net)}`;
	});

	public readonly sloops = computed(() => this.buildCost().sloops);

	public readonly shards = computed(() => this.buildCost().shards);

	public readonly sloopIcon = computed(() =>
		this.versionManager.activeVersionData()?.iconForClassName(SpecialClasses.SomersloopItem) ?? null);

	public readonly shardIcon = computed(() =>
		this.versionManager.activeVersionData()?.iconForClassName(SpecialClasses.PowerShardItem) ?? null);

	public readonly hasGraph = computed(() => this.graphNodes().length > 0);

	public readonly warningEntries: Signal<GraphWarningEntry[]>;

	public readonly poolWarnings = computed<PoolResourceStatus[]>(() => {
		const plan = this.planManager.activePlan();
		if (!plan || this.planManager.activePlanReadOnly()) {
			return [];
		}
		return this.pool.overUsed(plan);
	});

	public readonly warningCount = computed(() =>
		this.warningEntries().reduce((sum, entry) => sum + entry.details.length, 0) + this.poolWarnings().length);

	private readonly warningFilterSignal = signal<GraphWarningKind | null>(null);

	public readonly warningFilter = computed<GraphWarningKind | null>(() => {
		const kind = this.warningFilterSignal();
		return kind !== null && this.warningFilters().some(chip => chip.kind === kind) ? kind : null;
	});

	public readonly warningFilters = computed<WarningKindFilter[]>(() => {
		const counts = new Map<GraphWarningKind, number>();
		this.warningEntries().forEach(entry => entry.details.forEach(detail =>
			counts.set(detail.kind, (counts.get(detail.kind) ?? 0) + 1)));
		if (this.poolWarnings().length > 0) {
			counts.set('pool', this.poolWarnings().length);
		}
		return PlannerStatusBarComponent.KIND_ORDER
			.filter(kind => counts.has(kind))
			.map(kind => ({kind, label: this.kindLabel(kind), count: counts.get(kind) ?? 0}));
	});

	public readonly visibleEntries = computed<GraphWarningEntry[]>(() => {
		const kind = this.warningFilter();
		if (kind === null) {
			return this.warningEntries();
		}
		return this.warningEntries()
			.map(entry => ({...entry, details: entry.details.filter(detail => detail.kind === kind)}))
			.filter(entry => entry.details.length > 0);
	});

	public readonly visiblePoolWarnings = computed<PoolResourceStatus[]>(() => {
		const kind = this.warningFilter();
		return kind === null || kind === 'pool' ? this.poolWarnings() : [];
	});

	/** Chips are listed in the order trouble usually needs fixing in. */
	private static readonly KIND_ORDER: GraphWarningKind[] = ['input', 'output', 'capacity', 'surplus', 'pool'];

	public readonly recalculationNeeded = computed(() =>
		this.planManager.activePlan()?.metadata?.recalculationNeeded ?? false);

	public readonly graphDirty: Signal<boolean>;

	public readonly automaticPaused = computed(() =>
		(this.planManager.activeSettings()?.calculationMode ?? 'automatic') === 'automatic'
		&& this.planManager.activePlanGraphDirty());

	private readonly graphNodes = computed(() => this.planManager.activePlan()?.graph?.nodes ?? []);

	public readonly subplanBuilds = computed(() => this.subplanBuildCounter.buildsOf(this.planManager.activePlan()));

	public readonly subplanBuildsText = computed(() => {
		const parent = this.subplanBuildCounter.parentOf(this.planManager.activePlan());
		const builds = this.subplanBuilds();
		return parent
			? `This subplan is built ${builds} times in ${parent.name}.`
			: `This subplan is built ${builds} times in its parent plan.`;
	});

	public constructor(
		private readonly planManager: PlanManager,
		private readonly plannerGraph: PlannerGraphService,
		private readonly breakdownService: PlanBreakdownService,
		private readonly pool: ResourcePoolService,
		public readonly actions: PlannerActionsService,
		public readonly rateFormatter: RateFormatter,
		private readonly versionManager: VersionManager,
		private readonly subplanBuildCounter: SubplanBuildCounter,
		private readonly mapPanelRequests: MapPanelRequests,
		private readonly panelLayout: PanelLayoutService,
		private readonly host: ElementRef<HTMLElement>,
	)
	{
		this.graphDirty = planManager.activePlanGraphDirty;
		this.warningEntries = plannerGraph.warningEntries;
	}

	public ngAfterViewInit(): void
	{
		if (typeof ResizeObserver === 'undefined') {
			return;
		}
		// Firefox has fired this while a computed was mid-evaluation, where the signal write throws NG0600.
		this.resizeObserver = new ResizeObserver(() => untracked(() => this.updateLayout()));
		this.resizeObserver.observe(this.host.nativeElement);
		this.measureElements().forEach(element => this.resizeObserver?.observe(element));
		this.updateLayout();
	}

	public ngOnDestroy(): void
	{
		this.resizeObserver?.disconnect();
	}

	public readonly buildingsTooltip = computed(() => this.builtBuildings() > 0
		? `Buildings, ${this.rateFormatter.amount(this.builtBuildings())} marked as done`
		: 'Buildings');

	private measureElements(): HTMLElement[]
	{
		return [this.measureFull, this.measureCompact, this.measureSummary, this.measureMenu, this.measureRightFull, this.measureRightIcon, this.measureRightMin]
			.filter((ref): ref is ElementRef<HTMLElement> => ref !== undefined)
			.map(ref => ref.nativeElement);
	}

	private updateLayout(): void
	{
		const host = this.host.nativeElement;
		const style = getComputedStyle(host);
		// A couple of pixels of slack keep sub-pixel rounding from clipping the last item.
		const available = host.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) - 2;
		const width = (ref: ElementRef<HTMLElement> | undefined): number => ref?.nativeElement.scrollWidth ?? 0;
		const stats: Record<StatusBarStatsMode, number> = {
			full: width(this.measureFull),
			compact: width(this.measureCompact),
			summary: width(this.measureSummary),
			menu: width(this.measureMenu),
		};
		const right = (layout: StatusBarLayout): number => width(
			layout.spotLabel ? this.measureRightFull : layout.stateText ? this.measureRightIcon : this.measureRightMin,
		);
		const layouts = PlannerStatusBarComponent.LAYOUTS;
		const fitting = layouts.find(layout => stats[layout.stats] + PlannerStatusBarComponent.GAP + right(layout) <= available);
		const next = fitting ?? layouts[layouts.length - 1];
		if (next !== this.layoutSignal()) {
			this.layoutSignal.set(next);
		}
	}

	public openFactorySites(): void
	{
		this.mapPanelRequests.request('sites');
		this.panelLayout.focusPanel('map');
	}

	public focusWarning(entry: GraphWarningEntry): void
	{
		this.plannerGraph.focusNode(entry.nodeId);
	}

	public selectWarningFilter(kind: GraphWarningKind): void
	{
		this.warningFilterSignal.set(this.warningFilter() === kind ? null : kind);
	}

	public clearWarningFilter(): void
	{
		this.warningFilterSignal.set(null);
	}

	public kindLabel(kind: GraphWarningKind): string
	{
		switch (kind) {
			case 'input': return 'Missing input';
			case 'output': return 'Missing output';
			case 'surplus': return 'Unused output';
			case 'capacity': return 'Too few machines';
			case 'pool': return 'Over the shared limit';
		}
	}

	public poolWarningText(status: PoolResourceStatus): string
	{
		return `mines ${this.rateFormatter.rate(status.usedByPlan, status.item)}, `
			+ `only ${this.rateFormatter.rate(status.available ?? 0, status.item)} left in the shared pool`;
	}


	private rangeText(power: PowerDraw): string
	{
		if (!power.isVariable()) {
			return '';
		}
		const band = power.average < 0 ? power.negate() : power;
		return `(${this.rateFormatter.powerRange(band.min, band.max)})`;
	}

}
