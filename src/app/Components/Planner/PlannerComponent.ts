import {AfterViewInit, Component, computed, effect, ElementRef, OnDestroy, signal, ViewChild, ChangeDetectionStrategy} from '@angular/core';
import {toObservable} from '@angular/core/rxjs-interop';
import {ActivatedRoute, Router} from '@angular/router';
import {combineLatest, debounceTime, distinctUntilChanged, filter, finalize, pairwise, skip, Subscription} from 'rxjs';
import {CodexNavigation} from '@src/Components/Codex/CodexNavigation';
import {PanelCodexNavigation} from '@src/Components/Codex/PanelCodexNavigation';
import {AddNodeDialogComponent} from '@src/Components/Planner/AddNode/AddNodeDialogComponent';
import {AddNodeFilter} from '@src/Components/Planner/AddNode/AddNodeFilter';
import {BlankContextMenu} from '@src/Components/Planner/ContextMenu/BlankContextMenu';
import {EdgeAmountAction} from '@src/Components/Planner/ContextMenu/EdgeAmountAction';
import {EdgeContextMenu} from '@src/Components/Planner/ContextMenu/EdgeContextMenu';
import {EdgeShortageMenu} from '@src/Components/Planner/ContextMenu/EdgeShortageMenu';
import {MultiNodeContextMenu} from '@src/Components/Planner/ContextMenu/MultiNodeContextMenu';
import {NodeContextMenu} from '@src/Components/Planner/ContextMenu/NodeContextMenu';
import {NodeResizeOptions} from '@src/Components/Planner/ContextMenu/NodeResizeOptions';
import {NodeSplitOptions} from '@src/Components/Planner/ContextMenu/NodeSplitOptions';
import {PlannerContextMenu} from '@src/Components/Planner/ContextMenu/PlannerContextMenu';
import {PlannerContextMenuComponent} from '@src/Components/Planner/ContextMenu/PlannerContextMenuComponent';
import {PlannerContextMenuService} from '@src/Components/Planner/ContextMenu/PlannerContextMenuService';
import {CalculatorTabDefinitions} from '@src/Components/Planner/Panels/Calculator/CalculatorTabDefinitions';
import {CalculatorTabStateService} from '@src/Components/Planner/Panels/Calculator/CalculatorTabStateService';
import {HotkeyAction} from '@src/Model/Hotkeys/HotkeyAction';
import {HotkeyCatalog} from '@src/Model/Hotkeys/HotkeyCatalog';
import {HotkeyItem} from '@src/Model/Hotkeys/HotkeyItem';
import {HotkeyItemSource} from '@src/Model/Hotkeys/HotkeyItemSource';
import {HotkeyRegistration} from '@src/Model/Hotkeys/HotkeyRegistration';
import {HotkeyService} from '@src/Model/Hotkeys/HotkeyService';
import {PlannerNodeTooltipComponent} from '@src/Components/Planner/Tooltip/PlannerNodeTooltipComponent';
import {PlannerNodeTooltipService} from '@src/Components/Planner/Tooltip/PlannerNodeTooltipService';
import {FolderRecalculationService} from '@src/Components/Planner/FolderRecalculationService';
import {GraphConnectToBlankRequest} from '@src/Components/Planner/GraphConnectToBlankRequest';
import {GraphContextMenuRequest} from '@src/Components/Planner/GraphContextMenuRequest';
import {GraphEdgeAddRequest} from '@src/Components/Planner/GraphEdgeAddRequest';
import {GraphEdgeAmountRequest} from '@src/Components/Planner/GraphEdgeAmountRequest';
import {GraphHistoryService} from '@src/Components/Planner/GraphHistoryService';
import {PreparedEdgeAdd} from '@src/Components/Planner/PreparedEdgeAdd';
import {NodeDoneRequest} from '@src/Components/Planner/NodeDoneRequest';
import {EdgeDoneRequest} from '@src/Components/Planner/EdgeDoneRequest';
import {GraphEdgeKey} from '@src/Model/Planner/Graph/GraphEdgeKey';
import {GraphEdgeGroups} from '@src/Model/Planner/Graph/GraphEdgeGroups';
import {RawGraphReader} from '@src/Model/Planner/Graph/RawGraphReader';
import {NodeLockRequest} from '@src/Components/Planner/NodeLockRequest';
import {NodeSplitRequest} from '@src/Components/Planner/NodeSplitRequest';
import {PlannerActionsService} from '@src/Components/Planner/PlannerActionsService';
import {PlannerGraphService} from '@src/Components/Planner/PlannerGraphService';
import {PlannerPanelCatalog} from '@src/Components/Planner/Panel/PlannerPanelCatalog';
import {ResultsTabDefinitions} from '@src/Components/Planner/Panels/Results/ResultsTabDefinitions';
import {ResultsTabStateService} from '@src/Components/Planner/Panels/Results/ResultsTabStateService';
import {PlannerPanelContainerComponent} from '@src/Components/Planner/Panel/PlannerPanelContainerComponent';
import {PanelLayoutService} from '@src/Components/Planner/Panel/PanelLayoutService';
import {MapPanelRequests} from '@src/Components/Map/MapPanelRequests';
import {PanelMapLocation} from '@src/Components/Map/PanelMapLocation';
import {VersionManager} from '@src/Model/Data/VersionManager';
import {OldGameVersion} from '@src/Model/OldTools/OldGameVersion';
import {OldPlanImporter} from '@src/Model/OldTools/OldPlanImporter';
import {OldToolsAutoImportService} from '@src/Model/OldTools/OldToolsAutoImportService';
import {OldToolsImportRequestService} from '@src/Model/OldTools/OldToolsImportRequestService';
import {OldToolsShareService} from '@src/Model/OldTools/OldToolsShareService';
import {CalculationMode} from '@src/Model/Planner/CalculationMode';
import {Graph} from '@src/Model/Planner/Graph/Graph';
import {GraphComposer} from '@src/Model/Planner/Graph/GraphComposer';
import {GraphEdge} from '@src/Model/Planner/Graph/GraphEdge';
import {GraphLayoutResolver} from '@src/Model/Planner/GraphLayoutResolver';
import {GroupingModeResolver} from '@src/Model/Planner/GroupingModeResolver';
import {GraphPoint} from '@src/Model/Planner/Graph/GraphPoint';
import {GraphDirection} from '@src/Model/Planner/GraphDirection';
import {GraphSnapshot} from '@src/Model/Planner/Graph/GraphSnapshot';
import {GraphEdgeBuilder} from '@src/Model/Planner/Graph/GraphEdgeBuilder';
import {GraphReconciler} from '@src/Model/Planner/Graph/GraphReconciler';
import {NodeResizer} from '@src/Model/Planner/NodeResizer';
import {NodeTypeConverter} from '@src/Model/Planner/NodeTypeConverter';
import {NodeMerger} from '@src/Model/Planner/NodeMerger';
import {NodeSplitter} from '@src/Model/Planner/NodeSplitter';
import {ByproductNode} from '@src/Model/Planner/Solver/Response/ByproductNode';
import {InputNode} from '@src/Model/Planner/Solver/Response/InputNode';
import {Node} from '@src/Model/Planner/Solver/Response/Node';
import {ProductNode} from '@src/Model/Planner/Solver/Response/ProductNode';
import {SolverResponse} from '@src/Model/Planner/Solver/Response/SolverResponse';
import {SubplanNode} from '@src/Model/Planner/Solver/Response/SubplanNode';
import {PlanInput} from '@src/Model/Planner/PlanInput';
import {ProductionRequest} from '@src/Model/Planner/ProductionRequest';
import {SubplanBuildCountRequest} from '@src/Components/Planner/SubplanBuildCountRequest';
import {SubplanScaleRequest} from '@src/Components/Planner/SubplanScaleRequest';
import {SubplanSizingRequest} from '@src/Components/Planner/SubplanSizingRequest';
import {Plan} from '@src/Model/Planner/Plan';
import {PlanManager} from '@src/Model/Planner/PlanManager';
import {PlannerLocationService} from '@src/Model/Planner/PlannerLocationService';
import {PlanSerializer} from '@src/Model/Planner/PlanSerializer';
import {SubplanIOResolver} from '@src/Model/Planner/SubplanIOResolver';
import {SubplanInliner} from '@src/Model/Planner/SubplanInliner';
import {SubplanInlineResult} from '@src/Model/Planner/SubplanInlineResult';
import {SubplanScaler} from '@src/Model/Planner/SubplanScaler';
import {SubplanSizeApplier} from '@src/Model/Planner/SubplanSizeApplier';
import {SubplanSyncService} from '@src/Components/Planner/SubplanSyncService';
import {NotificationService} from '@src/Model/NotificationService';
import {ProductionSolverService} from '@src/Model/Planner/ProductionSolverService';
import {RateFormatter} from '@src/Model/RateFormatter';
import {SignInPromptService} from '@src/Model/Auth/SignInPromptService';
import {SettingsManager} from '@src/Model/Settings/SettingsManager';
import {ActiveShareManager} from '@src/Model/Shares/ActiveShareManager';
import {PageMetaService} from '@src/Model/Meta/PageMetaService';
import {PlanMetaResolver} from '@src/Model/Meta/PlanMetaResolver';
import {ShareMetaResolver} from '@src/Model/Meta/ShareMetaResolver';
import {ActivePlanLinkManager} from '@src/Model/PlanLinks/ActivePlanLinkManager';
import {PlanLinkUnavailableDialogComponent} from '@src/Components/Planner/Share/PlanLinkUnavailableDialogComponent';
import {PlanShareDialogComponent} from '@src/Components/Planner/Share/PlanShareDialogComponent';
import {GraphLayoutLockService} from '@src/Components/Planner/GraphLayoutLockService';
import {ShareDialogService} from '@src/Components/Planner/Share/ShareDialogService';
import {GraphExportDialogComponent} from '@src/Components/Planner/Export/GraphExportDialogComponent';
import {PlanExportDialogComponent} from '@src/Components/Planner/PlanFiles/PlanExportDialogComponent';
import {PlanImportDialogComponent} from '@src/Components/Planner/PlanFiles/PlanImportDialogComponent';
import {PlanFileDialogService} from '@src/Model/PlanFiles/PlanFileDialogService';
import {GraphExportDialogService} from '@src/Components/Planner/Export/GraphExportDialogService';
import {SolveSettingsError} from '@src/Model/Planner/Solver/SolveSettingsError';
import {ConfirmDialogService} from '@src/Components/Common/ConfirmDialogService';

@Component({
	templateUrl: './PlannerComponent.html',
	imports: [PlannerPanelContainerComponent, PlannerContextMenuComponent, PlannerNodeTooltipComponent, AddNodeDialogComponent, PlanShareDialogComponent, PlanLinkUnavailableDialogComponent, GraphExportDialogComponent, PlanExportDialogComponent, PlanImportDialogComponent],
	providers: [
		FolderRecalculationService,
		SubplanSyncService,
		PlannerGraphService,
		// Component-scoped: both need the planner's graph layout.
		OldPlanImporter,
		OldToolsAutoImportService,
		PanelLayoutService,
		PlannerActionsService,
		PlannerContextMenuService,
		PlannerNodeTooltipService,
		GraphHistoryService,
		{provide: CodexNavigation, useClass: PanelCodexNavigation},
		// Lets the calculator ask the map panel to draw or show something.
		MapPanelRequests,
	],
	changeDetection: ChangeDetectionStrategy.Eager,
	host: {style: 'position: fixed; top: var(--navbar-height, 56px); left: 0; right: 0; bottom: 0; overflow: hidden;'},
})
export class PlannerComponent implements AfterViewInit, OnDestroy, HotkeyItemSource
{

	// Matches the reconciler's absolute warning tolerance.
	private static readonly FLOW_TOLERANCE = 0.001;
	private static readonly RATIO_TOLERANCE = 1e-4;

	@ViewChild('graphContainer') private graphContainerRef!: ElementRef<HTMLElement>;

	private hotkeyRegistrations: HotkeyRegistration[] = [];

	private readonly plansHotkeyRetries = new Set<HotkeyAction>();

	private readonly subscription = new Subscription();
	private calcSubscription: Subscription | null = null;
	private renderedPlanId: string | null = null;
	private keepViewportForPlanId: string | null = null;

	/** Keeps a stale URL param (State → URL navigation is async) from re-activating the plan just left. */
	private urlAppliedPlanId: string | null = null;

	private readonly addNodePositionSignal = signal<GraphPoint | null>(null);
	public readonly addNodeOpen = computed(() => this.addNodePositionSignal() !== null);

	private readonly pendingConnectSignal = signal<GraphConnectToBlankRequest | null>(null);
	public readonly addNodeFilter = computed<AddNodeFilter | null>(() => {
		const pending = this.pendingConnectSignal();
		if (!pending) {
			return null;
		}
		return {itemClassName: pending.itemClassName, role: pending.side === 'output' ? 'consumer' : 'producer'};
	});

	private readonly addNodeSuggestedAmountSignal = signal<number | null>(null);
	public readonly addNodeSuggestedAmount = this.addNodeSuggestedAmountSignal.asReadonly();

	public constructor(
		private readonly confirmDialog: ConfirmDialogService,
		private readonly layoutLock: GraphLayoutLockService,
		private readonly planManager: PlanManager,
		private readonly planSerializer: PlanSerializer,
		private readonly productionSolver: ProductionSolverService,
		private readonly graphComposer: GraphComposer,
		private readonly graphReconciler: GraphReconciler,
		private readonly nodeResizer: NodeResizer,
		private readonly nodeSplitter: NodeSplitter,
		private readonly nodeMerger: NodeMerger,
		private readonly nodeTypeConverter: NodeTypeConverter,
		private readonly edgeBuilder: GraphEdgeBuilder,
		private readonly plannerGraph: PlannerGraphService,
		private readonly panelLayout: PanelLayoutService,
		private readonly actions: PlannerActionsService,
		private readonly history: GraphHistoryService,
		private readonly contextMenu: PlannerContextMenuService,
		private readonly hotkeys: HotkeyService,
		private readonly calculatorTabs: CalculatorTabStateService,
		private readonly versionManager: VersionManager,
		private readonly graphLayout: GraphLayoutResolver,
		private readonly groupingModes: GroupingModeResolver,
		private readonly subplanResolver: SubplanIOResolver,
		private readonly subplanScaler: SubplanScaler,
		private readonly subplanInliner: SubplanInliner,
		private readonly subplanSizes: SubplanSizeApplier,
		private readonly subplanSync: SubplanSyncService,
		private readonly notifications: NotificationService,
		private readonly rateFormatter: RateFormatter,
		private readonly settings: SettingsManager,
		private readonly plannerLocation: PlannerLocationService,
		private readonly activeShare: ActiveShareManager,
		public readonly planLink: ActivePlanLinkManager,
		public readonly shareDialog: ShareDialogService,
		public readonly exportDialog: GraphExportDialogService,
		public readonly planFiles: PlanFileDialogService,
		private readonly folderRecalculation: FolderRecalculationService,
		private readonly signInPrompt: SignInPromptService,
		private readonly resultsTabs: ResultsTabStateService,
		private readonly oldToolsImports: OldToolsImportRequestService,
		private readonly oldToolsShares: OldToolsShareService,
		private readonly oldToolsAutoImport: OldToolsAutoImportService,
		private readonly pageMeta: PageMetaService,
		private readonly shareMeta: ShareMetaResolver,
		private readonly planMeta: PlanMetaResolver,
		private readonly route: ActivatedRoute,
		private readonly router: Router,
	)
	{
		PlannerPanelCatalog.PANELS.forEach(panel => panelLayout.register(panel));
		ResultsTabDefinitions.ALL.filter(tab => tab.id !== 'summary').forEach(tab => panelLayout.registerAlias({
			id: tab.id,
			panelId: PlannerPanelCatalog.RESULTS,
			label: tab.label,
			helpTopic: tab.helpTopic,
			activate: () => resultsTabs.setActiveTab(tab.id),
			isActive: () => resultsTabs.activeTab() === tab.id,
		}));

		panelLayout.applyLayout(this.settings.panels());

		this.registerHotkeys();

		if (this.route.snapshot.queryParamMap.has('codex')) {
			panelLayout.focusPanel('codex');
		}
		if (this.route.snapshot.queryParamMap.has('help')) {
			panelLayout.focusPanel('help');
		}
		if (Object.values(PanelMapLocation.PARAMS).some(param => this.route.snapshot.queryParamMap.has(param))) {
			panelLayout.focusPanel('map');
		}

		// Old share links carry the key to import. The plans panel owns the dialog, so the request is parked for it; the params leave the URL so a reload or copied link does not import the line again.
		this.acceptOldToolsImportLink();

		this.oldToolsAutoImport.run();

		this.subscription.add(
			this.actions.calculateRequests.subscribe(() => this.calculate()),
		);

		this.subscription.add(
			this.actions.cancelRequests.subscribe(() => this.cancelCalculation()),
		);

		this.subscription.add(
			this.actions.nodeUpdateRequests.subscribe(node => this.applyNodeUpdate(node)),
		);

		this.subscription.add(
			this.actions.nodeLockRequests.subscribe(request => this.applyLockChange(request)),
		);

		this.subscription.add(
			this.actions.nodeDoneRequests.subscribe(request => this.applyDoneChange(request)),
		);

		this.subscription.add(
			this.actions.edgeDoneRequests.subscribe(request => this.applyEdgeDoneChange(request)),
		);

		this.subscription.add(
			this.actions.relayoutRequests.subscribe(() => void this.relayoutGraph()),
		);

		this.subscription.add(
			this.actions.nodeAddRequests.subscribe(position => this.addNodePositionSignal.set(position)),
		);

		this.subscription.add(
			this.actions.edgeAddRequests.subscribe(request => this.applyEdgeAdd(request)),
		);

		this.subscription.add(
			this.actions.connectToBlankRequests.subscribe(request => this.beginConnectToBlank(request)),
		);

		this.subscription.add(
			this.actions.edgeDeleteRequests.subscribe(edge => this.applyEdgeDelete(edge)),
		);

		this.subscription.add(
			this.actions.edgeAmountRequests.subscribe(request => this.applyEdgeAmount(request)),
		);

		this.subscription.add(
			this.actions.nodeSplitRequests.subscribe(request => this.applyNodeSplit(request)),
		);

		this.subscription.add(
			this.actions.nodeMergeRequests.subscribe(nodeIds => this.applyNodeMerge(nodeIds)),
		);

		this.subscription.add(
			this.actions.nodeDeleteRequests.subscribe(nodeIds => this.applyNodeDelete(nodeIds)),
		);

		this.subscription.add(
			toObservable(computed(() => {
				const planGraph = this.planManager.activePlan()?.settings.graph;
				return JSON.stringify({
					global: this.settings.graph(),
					numbers: this.settings.numbers(),
					machineColors: planGraph?.machineColors ?? {},
				});
			})).pipe(skip(1), distinctUntilChanged()).subscribe(() => this.restyleGraph()),
		);

		this.subscription.add(
			this.actions.subplanCreateRequests.subscribe(position => this.createSubplanNode(position)),
		);

		this.subscription.add(
			this.actions.subplanConvertRequests.subscribe(nodeIds => void this.convertToSubplan(nodeIds)),
		);

		this.subscription.add(
			this.actions.subplanUnpackRequests.subscribe(nodeId => this.unpackSubplan(nodeId)),
		);

		this.subscription.add(
			this.actions.subplanScaleRequests.subscribe(request => this.applySubplanScale(request)),
		);

		this.subscription.add(
			this.actions.subplanBuildCountRequests.subscribe(request => this.applySubplanBuildCount(request)),
		);

		this.subscription.add(
			this.actions.subplanSizingRequests.subscribe(request => this.applySubplanSizing(request)),
		);

		this.subscription.add(
			this.actions.undoRequests.subscribe(() => this.undo()),
		);

		this.subscription.add(
			this.actions.redoRequests.subscribe(() => this.redo()),
		);

		// pairwise + same-id guard: plan switches and graph saves must not trigger a solve.
		this.subscription.add(
			toObservable(computed(() => {
				const plan = this.planManager.activePlan();
				const defaults = this.settings.planDefaults();
				return plan === null ? null : {
					id: plan.id,
					mode: this.modeOf(plan),
					graph: plan.graph,
					requestsKey: JSON.stringify({
						// powerUnit is display-only - must not re-solve.
						requests: plan.requests.map(r => ({itemClassName: r.itemClassName, ratePerMinute: r.ratePerMinute, mode: r.mode})),
						inputs: plan.inputs,
						recipes: plan.settings.enabledRecipes ?? [defaults.alternateRecipes, defaults.conversionRecipes],
						machines: plan.settings.disabledMachines,
						limits: [plan.settings.resourceLimits, plan.settings.disabledResources, plan.settings.resourceWeightMode, plan.settings.resourceWeights],
						fuels: plan.settings.enabledFuels,
						byproducts: plan.settings.disabledByproducts,
						sinkable: plan.settings.sinkableItems,
						factoryPower: [plan.settings.producePowerForFactory, plan.settings.excessPowerPercent],
						extraPower: [plan.settings.geothermalGenerators, plan.settings.alienPowerAugmenters],
						optimisation: plan.settings.optimisation,
						sloops: [plan.settings.maxSloops, plan.settings.sloopAccuracy],
						clocks: [plan.settings.defaultClockSpeed, plan.settings.recipeClockSpeeds, plan.settings.machineClockSpeeds, plan.settings.generatorClockSpeeds],
						grouping: this.groupingModes.resolve(plan.settings),
					}),
				};
			})).pipe(
				pairwise(),
				filter(([previous, current]) =>
					previous !== null && current !== null
					&& current.mode === 'automatic'
					&& current.id === previous.id
					&& current.requestsKey !== previous.requestsKey
					// Requests and graph changing together is a resize by the parent plan: the graph already fits the new requests.
					&& current.graph === previous.graph),
				debounceTime(200),
			).subscribe(() => {
				const plan = this.planManager.activePlan();
				if (!plan) return;
				// A dirty graph pauses automatic mode silently - asking meant a blocking dialog on every keystroke.
				if (plan.metadata?.graphDirty ?? false) {
					return;
				}
				this.calculate();
			}),
		);

		this.subscription.add(
			this.plannerGraph.contextMenuRequests.subscribe(request => this.openContextMenu(request)),
		);

		this.subscription.add(
			this.plannerGraph.graphEditStarts.subscribe(() => {
				const plan = this.planManager.activePlan();
				if (plan && plan.id === this.renderedPlanId) {
					this.history.push(this.snapshotOf(plan));
				}
			}),
		);

		this.subscription.add(
			this.plannerGraph.graphChanges.pipe(debounceTime(500)).subscribe(() => {
				const planId = this.planManager.activePlanId();
				if (planId !== null && planId === this.renderedPlanId) {
					this.planManager.touchGraph(planId);
				}
			}),
		);

		this.subscription.add(
			combineLatest([this.route.paramMap, toObservable(this.planManager.plans)]).subscribe(([params, plans]) => {
				const planId = params.get('planId');
				if (!planId) {
					this.urlAppliedPlanId = null;
					return;
				}
				if (planId === this.urlAppliedPlanId) return;
				if (planId === this.planManager.activePlanId()) {
					this.urlAppliedPlanId = planId;
					return;
				}
				if (plans.some(p => p.id === planId)) {
					this.urlAppliedPlanId = planId;
					this.planManager.setActivePlan(planId);
					return;
				}
				// Must be the version-scoped flag - from a version-less page the store is "loaded" while still empty.
				if (this.planManager.loadedForActiveVersion()) {
					this.planLink.open(planId);
				}
			}),
		);

		// skip(1) keeps a shared link from being stripped on load; the local flag is in the key so moving a device plan into the account updates the URL.
		this.subscription.add(
			toObservable(computed(() => {
				const id = this.planManager.activePlanId();
				return {id, folderId: this.planManager.activeFolderId(), local: id !== null && this.planManager.isLocalPlan(id)};
			}))
				.pipe(skip(1))
				.subscribe(({id: activeId, folderId, local}) => {
					if (activeId !== null && this.planManager.isSharedPlan(activeId)) return;
					const id = local ? null : activeId;
					const inShare = this.route.snapshot.paramMap.get('shareId') !== null;
					if (inShare && id === null && folderId === null) return;
					if (!inShare && id === this.route.snapshot.paramMap.get('planId')) return;
					const version = this.versionManager.activeVersion();
					if (!version) return;
					const slug = this.versionManager.urlSlug(version);
					void this.router.navigate(
						id ? ['/', slug, 'planner', id] : ['/', slug, 'planner'],
						{queryParamsHandling: 'preserve'},
					);
				}),
		);

		const panelParams: Record<string, string[]> = {
			codex: ['codex'],
			help: ['help'],
			map: Object.values(PanelMapLocation.PARAMS),
		};
		for (const [panel, params] of Object.entries(panelParams)) {
			this.subscription.add(
				toObservable(computed(() => this.panelLayout.isOpen(panel))).pipe(skip(1)).subscribe(open => {
					if (!open && params.some(param => this.route.snapshot.queryParamMap.has(param))) {
						void this.router.navigate([], {
							relativeTo: this.route,
							queryParams: Object.fromEntries(params.map(param => [param, null])),
							queryParamsHandling: 'merge',
						});
					}
				}),
			);
		}

		this.subscription.add(
			this.route.paramMap.subscribe(params => {
				const version = this.versionManager.activeVersion();
				if (!version) return;
				this.plannerLocation.remember(this.versionManager.urlSlug(version), params.get('planId'));
			}),
		);

		// Also re-render when read-only state flips (moving a device plan into the account keeps it selected).
		this.subscription.add(
			toObservable(this.planManager.activePlan).pipe(skip(1)).subscribe(plan => {
				// A plan picked before the view exists is rendered by ngAfterViewInit.
				if (!this.graphContainerRef) return;
				if (plan?.id === this.renderedPlanId && (plan === null || this.planManager.isReadOnlyPlan(plan.id) === this.plannerGraph.readOnly)) return;
				this.actions.setSolveError(null);
				this.renderPlan(plan);
			}),
		);

		this.subscription.add(
			this.planManager.scrubbedGraphs.subscribe(planIds => this.refreshScrubbedGraph(planIds)),
		);

		this.subscription.add(
			this.folderRecalculation.graphReplaced.subscribe(planId => this.refreshScrubbedGraph([planId])),
		);

		this.subscription.add(
			this.subplanSync.graphChanged.subscribe(planId => this.refreshScrubbedGraph([planId])),
		);

		// Settles after every burst of changes; the sync itself writes plans, which simply schedules one more quiet pass.
		this.subscription.add(
			toObservable(this.planManager.plans).pipe(debounceTime(600)).subscribe(() => {
				if (this.planManager.loadedForActiveVersion()) {
					void this.subplanSync.sync(this.renderedPlanId);
				}
			}),
		);

		this.subscription.add(
			toObservable(computed(() => new Map(this.planManager.plans().map(p => [p.id, p.name]))))
				.pipe(pairwise())
				.subscribe(([previous, current]) => {
					const renamed = [...current].some(([id, name]) => previous.has(id) && previous.get(id) !== name);
					if (renamed) {
						this.refreshRenderedSubplanNodes();
					}
				}),
		);

		// paramMap emits synchronously, so share mode activates within the constructor.
		this.subscription.add(
			this.route.paramMap.subscribe(params => {
				const shareId = params.get('shareId');
				if (shareId !== null) {
					this.activeShare.open(shareId);
				} else {
					this.activeShare.close();
				}
				const planId = params.get('planId');
				if (planId === null || this.planManager.plans().some(p => p.id === planId)) {
					this.planLink.close();
				}
			}),
		);

		// An open share or plan names the tab; with nothing open the route title set by AppTitleStrategy shows.
		effect(() => {
			const payload = this.activeShare.payload();
			if (payload !== null) {
				this.pageMeta.set(this.shareMeta.resolve(payload));
				return;
			}
			const plan = this.planManager.activePlan();
			if (plan !== null) {
				this.pageMeta.set(this.planMeta.resolve(plan));
				return;
			}
			this.pageMeta.clear();
		});
	}

	public ngAfterViewInit(): void
	{
		this.renderPlan(this.planManager.activePlan());
		this.openRequestedPanel();
	}

	/** Deferred to here: the panel container decides mobile layout only in its own ngAfterViewInit. */
	private openRequestedPanel(): void
	{
		const requested = this.route.snapshot.queryParamMap.get('panel');
		if (requested === null) {
			return;
		}
		if (this.panelLayout.knows(requested)) {
			this.panelLayout.focusPanel(requested);
		}
		void this.router.navigate([], {
			relativeTo: this.route,
			queryParams: {panel: null},
			queryParamsHandling: 'merge',
			replaceUrl: true,
		});
	}

	private acceptOldToolsImportLink(): void
	{
		const params = this.route.snapshot.queryParamMap;
		const importOld = params.get('importOld');
		if (importOld === null) {
			return;
		}
		const sourceVersion = params.get('importOldVersion');
		this.oldToolsImports.request({
			shareKeys: importOld === 'local' ? [] : this.oldToolsShares.parseShareKeyList(importOld),
			sourceVersion: sourceVersion === '0.8' || sourceVersion === '1.0' || sourceVersion === '1.0-ficsmas' ? sourceVersion as OldGameVersion : null,
			localLines: importOld === 'local',
		});
		this.panelLayout.focusPanel('plans');
		void this.router.navigate([], {
			relativeTo: this.route,
			queryParams: {importOld: null, importOldVersion: null},
			queryParamsHandling: 'merge',
			replaceUrl: true,
		});
	}

	public ngOnDestroy(): void
	{
		this.cancelCalculation();
		this.subscription.unsubscribe();
		this.hotkeyRegistrations.forEach(registration => registration.unregister());
		this.hotkeyRegistrations = [];
		this.activeShare.close();
		this.planLink.close();
		this.pageMeta.clear();
	}

	public hotkeyItems(): HotkeyItem[]
	{
		if (this.planManager.activePlanReadOnly()) {
			return [];
		}
		const selectionMenu = this.menuFor(this.plannerGraph.selectedNodes(), this.plannerGraph.selectedEdge(), false);
		return [
			...this.blankMenu(this.plannerGraph.canvasCenter()).getItems(),
			...(selectionMenu?.getItems() ?? []),
		];
	}

	private registerHotkeys(): void
	{
		this.hotkeyRegistrations.push(
			this.hotkeys.registerSource(this),
			this.hotkeys.register('planner.calculate', () => this.runIfEditable(() => this.actions.requestCalculate())),
			this.hotkeys.register('planner.rearrange', () => this.runIfEditable(() => this.actions.requestRelayout())),
			this.hotkeys.register('planner.undo', () => this.runIfEditable(() => this.undo())),
			this.hotkeys.register('planner.redo', () => this.runIfEditable(() => this.redo())),
			this.hotkeys.register('planner.zoomIn', () => this.plannerGraph.zoomIn()),
			this.hotkeys.register('planner.zoomOut', () => this.plannerGraph.zoomOut()),
			this.hotkeys.register('planner.zoomFit', () => this.plannerGraph.zoomFit()),
			this.hotkeys.register('planner.export', () => this.exportDialog.open()),
			this.hotkeys.register('planner.lockLayout', () => this.layoutLock.toggle()),
		);
		CalculatorTabDefinitions.ALL.forEach(definition => {
			this.hotkeyRegistrations.push(this.hotkeys.register(definition.hotkey, () => {
				this.panelLayout.focusPanel('calculator');
				this.calculatorTabs.setActiveTab(definition.id);
			}));
		});
		ResultsTabDefinitions.ALL.forEach(definition => {
			if (definition.hotkey !== null) {
				this.hotkeyRegistrations.push(this.hotkeys.register(definition.hotkey, () => this.panelLayout.focusPanel(definition.id)));
			}
		});
		this.panelLayout.registered().forEach(panel => {
			if (panel.hotkey) {
				const id = panel.id;
				this.hotkeyRegistrations.push(this.hotkeys.register(panel.hotkey, () => this.panelLayout.toggleFromRail(id)));
			}
		});
		// The Plans tree only handles these while visible, so show it and re-run the key next tick.
		HotkeyCatalog.definitionsOf('plans').forEach(definition => {
			this.hotkeyRegistrations.push(this.hotkeys.register(definition.action, () => this.openPlansPanelAndRun(definition.action)));
		});
	}

	/** Single retry, so an unanswered key doesn't bounce between here and the hotkey service. */
	private openPlansPanelAndRun(action: HotkeyAction): void
	{
		if (this.plansHotkeyRetries.has(action)) {
			return;
		}
		this.plansHotkeyRetries.add(action);
		this.panelLayout.focusPanel('plans');
		setTimeout(() => {
			this.hotkeys.run(action);
			this.plansHotkeyRetries.delete(action);
		});
	}

	private runIfEditable(action: () => void): void
	{
		if (!this.planManager.activePlanReadOnly()) {
			action();
		}
	}

	private openContextMenu(request: GraphContextMenuRequest): void
	{
		if (this.planManager.activePlanReadOnly()) {
			return;
		}
		const menu = this.menuFor(request.nodes, request.edge ?? null, request.inInspector === true) ?? this.blankMenu(request.local);
		this.contextMenu.open(menu, request.clientX, request.clientY);
	}

	private blankMenu(local: GraphPoint): BlankContextMenu
	{
		return new BlankContextMenu(this.actions, local, this.planManager.activePlan() !== null);
	}

	/** The menu for a selected connection or nodes; null when nothing is selected. */
	private menuFor(nodes: Node[], edge: GraphEdge | null, inInspector: boolean): PlannerContextMenu | null
	{
		if (edge) {
			const amounts = this.edgeAmountActions(edge);
			return new EdgeContextMenu(edge, this.edgeMenuTitle(edge), amounts.minimise, amounts.maximise, this.actions, this.panelLayout, this.plannerGraph, inInspector);
		}
		if (nodes.length === 1) {
			return new NodeContextMenu(nodes[0], this.nodeResizeOptions(nodes[0]), this.nodeSplitOptions(nodes[0]),
				this.nodeTypeConverter.converted(nodes[0], this.versionManager.activeVersionData()),
				this.actions, this.panelLayout, this.plannerGraph, inInspector);
		}
		if (nodes.length > 1) {
			return new MultiNodeContextMenu(nodes, this.nodeMerger.blocker(nodes), this.actions);
		}
		return null;
	}

	private edgeMenuTitle(edge: GraphEdge): string
	{
		const item = this.versionManager.activeItem(edge.itemClassName);
		return `${item?.name ?? edge.itemClassName} - ${this.rateFormatter.rate(edge.amount, item)}`;
	}

	private reviveActiveGraph(): Graph | null
	{
		const plan = this.planManager.activePlan();
		if (!plan?.graph || plan.id !== this.renderedPlanId) {
			return null;
		}
		try {
			return this.planSerializer.reviveGraph(plan.graph);
		} catch {
			return null;
		}
	}

	/** A plan without a graph yet counts as an empty one only when allowEmpty is set; failure null means a revive error stays silent. */
	private editableGraph(failure: string | null, allowEmpty = false): {plan: Plan; graph: Graph} | null
	{
		if (this.planManager.activePlanReadOnly()) {
			return null;
		}
		const plan = this.planManager.activePlan();
		if (!plan || plan.id !== this.renderedPlanId) {
			return null;
		}
		if (!plan.graph) {
			return allowEmpty ? {plan, graph: {nodes: [], edges: []}} : null;
		}
		try {
			return {plan, graph: this.planSerializer.reviveGraph(plan.graph)};
		} catch (err) {
			if (failure !== null) {
				this.notifications.show(`${failure}: ${String(err)}`);
			}
			return null;
		}
	}

	/** Not dirty leaves the plan's dirty flag as it was rather than clearing it. */
	private commitEdit(plan: Plan, graph: Graph, dirty: boolean, selectIds?: string[]): void
	{
		this.plannerGraph.refresh(this.graphContainerRef.nativeElement, graph);
		if (selectIds !== undefined) {
			this.plannerGraph.selectNodesById(selectIds);
		}
		if (dirty) {
			this.planManager.setGraph(plan.id, graph, true);
		} else {
			this.planManager.setGraph(plan.id, graph);
		}
	}

	/** Read before the refresh: an edit may land after another node was selected. */
	private keptSelectionOr(nodeId: string): string[]
	{
		const selectedIds = this.plannerGraph.selectedNodes().map(node => node.id);
		return selectedIds.length > 0 ? selectedIds : [nodeId];
	}

	private edgeAmountActions(edge: GraphEdge): {minimise: EdgeAmountAction | null; maximise: EdgeAmountAction | null}
	{
		const graph = this.reviveActiveGraph();
		if (!graph) {
			return {minimise: null, maximise: null};
		}
		const item = this.versionManager.activeItem(edge.itemClassName);
		const provided = this.graphReconciler.spareOutput(graph, edge.sourceId, edge.itemClassName) + edge.amount;
		const needed = this.graphReconciler.remainingDemand(graph, edge.targetId, edge.itemClassName) + edge.amount;
		const lower = Math.min(provided, needed);
		const upper = Math.max(provided, needed);
		const equal = upper - lower <= PlannerComponent.FLOW_TOLERANCE;
		return {
			minimise: !equal && Math.abs(edge.amount - lower) > PlannerComponent.FLOW_TOLERANCE
				? {amount: lower, label: `Minimise (${this.rateFormatter.rate(lower, item)})`}
				: null,
			maximise: !equal && Math.abs(edge.amount - upper) > PlannerComponent.FLOW_TOLERANCE
				? {amount: upper, label: `Maximise (${this.rateFormatter.rate(upper, item)})`}
				: null,
		};
	}

	private nodeResizeOptions(node: Node): NodeResizeOptions
	{
		const none: NodeResizeOptions = {minimise: null, maximise: null};
		if (!this.nodeResizer.isResizable(node)) {
			return none;
		}
		const graph = this.reviveActiveGraph();
		if (!graph) {
			return none;
		}
		const ratios = this.nodeResizer.edgeRatios(node, graph.edges);
		if (ratios.length === 0) {
			return none;
		}
		const minRatio = Math.min(...ratios);
		const maxRatio = Math.max(...ratios);
		return {
			minimise: minRatio < 1 - PlannerComponent.RATIO_TOLERANCE ? this.nodeResizer.scaled(node, minRatio) : null,
			maximise: maxRatio > 1 + PlannerComponent.RATIO_TOLERANCE ? this.nodeResizer.scaled(node, maxRatio) : null,
		};
	}

	private nodeSplitOptions(node: Node): NodeSplitOptions
	{
		const none: NodeSplitOptions = {inputs: 1, outputs: 1, both: 1};
		if (!this.nodeSplitter.isSplittable(node)) {
			return none;
		}
		const graph = this.reviveActiveGraph();
		if (!graph) {
			return none;
		}
		return {
			inputs: this.nodeSplitter.pieceCount(graph, node.id, 'inputs'),
			outputs: this.nodeSplitter.pieceCount(graph, node.id, 'outputs'),
			both: this.nodeSplitter.pieceCount(graph, node.id, 'both'),
		};
	}

	private applyNodeSplit(request: NodeSplitRequest): void
	{
		const editable = this.editableGraph('Could not split the node');
		if (!editable) {
			return;
		}
		const {plan, graph} = editable;

		const node = graph.nodes.find(candidate => candidate.id === request.nodeId);
		if (!node) {
			return;
		}

		const size = this.plannerGraph.nodeSize(node);
		const layout = this.graphLayout.resolve(plan.settings.graph);
		const offset: GraphPoint = this.isVertical(layout.direction)
			? {x: size.width + layout.nodeSpacing, y: 0}
			: {x: 0, y: size.height + layout.nodeSpacing};

		const updated = this.nodeSplitter.split(graph, request.nodeId, request.mode, offset);
		if (!updated) {
			return;
		}

		this.history.push(this.snapshotOf(plan));

		const before = new Set(graph.nodes.map(candidate => candidate.id));
		const pieceIds = updated.nodes
			.filter(candidate => candidate.id === request.nodeId || !before.has(candidate.id))
			.map(candidate => candidate.id);
		this.commitEdit(plan, updated, true, pieceIds);
	}

	private applyNodeMerge(nodeIds: string[]): void
	{
		const editable = this.editableGraph('Could not merge the nodes');
		if (!editable) {
			return;
		}
		const {plan, graph} = editable;

		const updated = this.nodeMerger.merge(graph, nodeIds);
		if (!updated) {
			return;
		}

		this.history.push(this.snapshotOf(plan));

		const remaining = new Set(updated.nodes.map(candidate => candidate.id));
		const mergedId = nodeIds.find(id => remaining.has(id));
		this.commitEdit(plan, updated, true, mergedId ? [mergedId] : []);
	}

	private applyNodeUpdate(updated: Node): void
	{
		const editable = this.editableGraph('Could not apply node update');
		if (!editable) {
			return;
		}
		const {plan, graph: current} = editable;

		// Inspector edits are debounced - the node may be gone by now.
		if (!current.nodes.some(node => node.id === updated.id)) {
			return;
		}

		// Snapshot before reconcile, which mutates edge amounts in place.
		this.history.push(this.snapshotOf(plan));

		const replaced: Graph = {
			nodes: current.nodes.map(node => node.id === updated.id ? updated : node),
			edges: current.edges,
		};
		const reconciled = this.graphReconciler.reconcile(replaced, updated.id);

		// A debounced inspector edit may land after another node was selected.
		this.commitEdit(plan, reconciled, true, this.keptSelectionOr(updated.id));
	}

	private applyEdgeAdd(request: GraphEdgeAddRequest): void
	{
		const prepared = this.prepareEdgeAdd(request);
		if (!prepared) {
			return;
		}
		const deficit = prepared.demand - prepared.spare;
		if (deficit > PlannerComponent.FLOW_TOLERANCE && this.nodeResizer.increasedOutput(prepared.source, request.itemClassName, deficit) !== null) {
			this.openEdgeShortageMenu(request, prepared, deficit);
			return;
		}
		this.insertPreparedEdge(prepared, request);
	}

	private prepareEdgeAdd(request: GraphEdgeAddRequest): PreparedEdgeAdd | null
	{
		const editable = this.editableGraph('Could not connect nodes');
		if (!editable) {
			return null;
		}
		const {plan, graph} = editable;

		const duplicate = graph.edges.some(edge => GraphEdgeKey.same(edge, request));
		const source = graph.nodes.find(node => node.id === request.sourceId);
		if (duplicate || !source || !graph.nodes.some(node => node.id === request.targetId)) {
			return null;
		}

		return {
			plan,
			graph,
			source,
			spare: this.graphReconciler.spareOutput(graph, request.sourceId, request.itemClassName),
			demand: this.graphReconciler.remainingDemand(graph, request.targetId, request.itemClassName),
		};
	}

	private insertPreparedEdge(prepared: PreparedEdgeAdd, request: GraphEdgeAddRequest): void
	{
		this.history.push(this.snapshotOf(prepared.plan));

		const amount = Math.min(prepared.spare, prepared.demand);
		const updated: Graph = {
			nodes: prepared.graph.nodes,
			edges: [...prepared.graph.edges, {sourceId: request.sourceId, targetId: request.targetId, itemClassName: request.itemClassName, amount, done: false}],
		};

		this.commitEdit(prepared.plan, updated, true);
	}

	private openEdgeShortageMenu(request: GraphEdgeAddRequest, prepared: PreparedEdgeAdd, deficit: number): void
	{
		const item = this.versionManager.activeItem(request.itemClassName);
		const menu = new EdgeShortageMenu(
			`${item?.name ?? request.itemClassName} - needs ${this.rateFormatter.rate(prepared.demand, item)}, ${this.rateFormatter.rate(prepared.spare, item)} free`,
			`Increase output by ${this.rateFormatter.rate(deficit, item)}`,
			`Keep output (connection gets ${this.rateFormatter.rate(prepared.spare, item)})`,
			() => this.applyEdgeAddIncreasing(request),
			() => {
				const revalidated = this.prepareEdgeAdd(request);
				if (revalidated) {
					this.insertPreparedEdge(revalidated, request);
				}
			},
		);
		this.contextMenu.open(menu, request.clientX, request.clientY);
	}

	private applyEdgeAddIncreasing(request: GraphEdgeAddRequest): void
	{
		const prepared = this.prepareEdgeAdd(request);
		if (!prepared) {
			return;
		}
		const deficit = prepared.demand - prepared.spare;
		const increased = deficit > PlannerComponent.FLOW_TOLERANCE
			? this.nodeResizer.increasedOutput(prepared.source, request.itemClassName, deficit)
			: null;
		if (!increased) {
			this.insertPreparedEdge(prepared, request);
			return;
		}

		this.history.push(this.snapshotOf(prepared.plan));

		const replaced: Graph = {
			nodes: prepared.graph.nodes.map(node => node.id === increased.id ? increased : node),
			edges: [...prepared.graph.edges, {sourceId: request.sourceId, targetId: request.targetId, itemClassName: request.itemClassName, amount: prepared.demand, done: false}],
		};
		const reconciled = this.graphReconciler.reconcile(replaced, increased.id);

		this.commitEdit(prepared.plan, reconciled, true);
	}

	private applyEdgeAmount(request: GraphEdgeAmountRequest): void
	{
		const editable = this.editableGraph('Could not change the connection amount');
		if (!editable) {
			return;
		}
		const {plan, graph} = editable;

		const index = graph.edges.findIndex(candidate => GraphEdgeKey.same(candidate, request.edge));
		if (index < 0) {
			return;
		}

		this.history.push(this.snapshotOf(plan));

		const edges = graph.edges.map((edge, i) => i === index ? {...edge, amount: request.amount} : edge);
		const updated: Graph = {
			nodes: this.withElasticEndpointsResized(graph.nodes, edges, edges[index]),
			edges,
		};

		this.commitEdit(plan, updated, true);
	}

	private withElasticEndpointsResized(nodes: Node[], edges: GraphEdge[], changed: GraphEdge): Node[]
	{
		return nodes.map(node => {
			if (node.id === changed.sourceId && node instanceof InputNode) {
				const total = edges.filter(edge => edge.sourceId === node.id).reduce((sum, edge) => sum + edge.amount, 0);
				return this.nodeResizer.withAmount(node, total);
			}
			if (node.id === changed.targetId && node instanceof ByproductNode) {
				const total = edges.filter(edge => edge.targetId === node.id).reduce((sum, edge) => sum + edge.amount, 0);
				return this.nodeResizer.withAmount(node, total);
			}
			return node;
		});
	}

	private applyEdgeDelete(edge: GraphEdge): void
	{
		const editable = this.editableGraph('Could not delete the connection');
		if (!editable) {
			return;
		}
		const {plan, graph} = editable;

		const remaining = graph.edges.filter(candidate => !GraphEdgeKey.same(candidate, edge));
		if (remaining.length === graph.edges.length) {
			return;
		}

		this.history.push(this.snapshotOf(plan));

		const updated: Graph = {nodes: graph.nodes, edges: remaining};
		this.commitEdit(plan, updated, true);
	}

	/** Undo only restores the parent graph - a deleted subplan comes back as a dangling node. */
	private applyNodeDelete(nodeIds: string[], confirmed = false): void
	{
		const editable = this.editableGraph('Could not delete nodes');
		if (!editable) {
			return;
		}
		const {plan, graph} = editable;

		const ids = new Set(nodeIds);
		const removed = graph.nodes.filter(node => ids.has(node.id));
		if (removed.length === 0) {
			return;
		}

		const subplans = removed.filter((node): node is SubplanNode => node instanceof SubplanNode);
		if (subplans.length > 0 && !confirmed) {
			const names = subplans.map(node => `"${node.getDisplayName()}"`).join(', ');
			const message = subplans.length === 1
				? `Delete subplan ${names}? This also removes it from your plans.`
				: `Delete subplans ${names}? This also removes them from your plans.`;
			// Started again from the top once answered: the graph may have been recalculated while the question was open.
			void this.confirmDialog.ask({message, confirmLabel: 'Delete', danger: true}).then(yes => {
				if (yes) {
					this.applyNodeDelete(nodeIds, true);
				}
			});
			return;
		}

		this.history.push(this.snapshotOf(plan));

		const updated: Graph = {
			nodes: graph.nodes.filter(node => !ids.has(node.id)),
			edges: graph.edges.filter(edge => !ids.has(edge.sourceId) && !ids.has(edge.targetId)),
		};
		this.commitEdit(plan, updated, true);
		subplans.forEach(node => this.planManager.deletePlan(node.subplanId));
	}

	private beginConnectToBlank(request: GraphConnectToBlankRequest): void
	{
		const editable = this.editableGraph(null);
		if (!editable) {
			return;
		}
		const {plan, graph} = editable;
		if (!graph.nodes.some(node => node.id === request.nodeId)) {
			return;
		}

		const free = request.side === 'output'
			? this.graphReconciler.spareOutput(graph, request.nodeId, request.itemClassName)
			: this.graphReconciler.remainingDemand(graph, request.nodeId, request.itemClassName);

		this.pendingConnectSignal.set(request);
		this.addNodeSuggestedAmountSignal.set(free > 0 ? free : null);
		this.addNodePositionSignal.set(request.position);
	}

	private snapshotOf(plan: Plan): GraphSnapshot
	{
		return {
			planId: plan.id,
			graphJson: plan.graph ? JSON.stringify(plan.graph) : null,
			subplansJson: JSON.stringify(this.planManager.subplansOf(plan.id)),
		};
	}

	private undo(): void
	{
		this.restoreSnapshot(current => this.history.undo(current));
	}

	private redo(): void
	{
		this.restoreSnapshot(current => this.history.redo(current));
	}

	private restoreSnapshot(pop: (current: GraphSnapshot) => GraphSnapshot | null): void
	{
		if (this.planManager.activePlanReadOnly()) {
			return;
		}
		const plan = this.planManager.activePlan();
		if (!plan || plan.id !== this.renderedPlanId) {
			return;
		}
		const snapshot = pop(this.snapshotOf(plan));
		if (!snapshot || snapshot.planId !== plan.id) {
			return;
		}

		// Always dirty: the restored graph may not match the current request.
		if (snapshot.graphJson === null) {
			this.plannerGraph.clear();
			this.planManager.setGraph(plan.id, null, true);
			this.restoreSubplans(plan.id, snapshot);
			return;
		}

		let graph: Graph;
		try {
			graph = this.planSerializer.reviveGraph(JSON.parse(snapshot.graphJson) as Graph);
		} catch (err) {
			this.notifications.show('Could not restore graph state: ' + String(err));
			return;
		}
		// Subplans first: their nodes show what is inside them, which must already be the restored state.
		this.restoreSubplans(plan.id, snapshot);
		this.plannerGraph.refresh(this.graphContainerRef.nativeElement, graph);
		this.planManager.setGraph(plan.id, graph, true);
	}

	/** Must run after the graph restore so the redo-side delete finds the node gone and scrubs nothing. */
	private restoreSubplans(planId: string, snapshot: GraphSnapshot): void
	{
		try {
			this.planManager.reconcileSubplans(planId, JSON.parse(snapshot.subplansJson) as Plan[]);
		} catch (err) {
			this.notifications.show('Could not restore subplans: ' + String(err));
		}
	}

	private applyLockChange(request: NodeLockRequest): void
	{
		const editable = this.editableGraph('Could not change node lock');
		if (!editable) {
			return;
		}
		const {plan, graph} = editable;

		this.history.push(this.snapshotOf(plan));

		const ids = new Set(request.nodeIds);
		graph.nodes.forEach(node => {
			if (ids.has(node.id)) {
				node.locked = request.locked;
			}
		});

		// Not dirty: every solve keeps locked nodes, and dirty would pause automatic mode.
		this.commitEdit(plan, graph, false, request.nodeIds.length === 1 ? request.nodeIds : undefined);
	}

	private applyDoneChange(request: NodeDoneRequest): void
	{
		const editable = this.editableGraph('Could not change node done state');
		if (!editable) {
			return;
		}
		const {plan, graph} = editable;

		this.history.push(this.snapshotOf(plan));

		const ids = new Set(request.nodeIds);
		graph.nodes.forEach(node => {
			if (ids.has(node.id)) {
				node.done = request.done;
			}
		});
		this.markEdgesWithNodes(graph, ids, request.done);

		// Not dirty: every solve carries done marks over (GraphComposer.carryDone), and dirty would pause automatic mode.
		this.commitEdit(plan, graph, false, request.nodeIds);
	}

	/**
	 * A connection between two of the changed nodes counts as part of the selection. With the auto setting, every other
	 * connection of a changed node follows its two nodes: done exactly when both are done.
	 */
	private markEdgesWithNodes(graph: Graph, changedIds: Set<string>, done: boolean): void
	{
		const autoDone = this.settings.graph().autoDoneConnections;
		const doneIds = new Set(graph.nodes.filter(node => node.done).map(node => node.id));
		graph.edges.forEach(edge => {
			const sourceChanged = changedIds.has(edge.sourceId);
			const targetChanged = changedIds.has(edge.targetId);
			if (sourceChanged && targetChanged) {
				edge.done = done;
			} else if (autoDone && (sourceChanged || targetChanged)) {
				edge.done = doneIds.has(edge.sourceId) && doneIds.has(edge.targetId);
			}
		});
	}

	private applyEdgeDoneChange(request: EdgeDoneRequest): void
	{
		const editable = this.editableGraph('Could not change the connection done state');
		if (!editable) {
			return;
		}
		const {plan, graph} = editable;

		const keys = new Set(request.edges.map(edge => GraphEdgeKey.of(edge)));
		const changed = graph.edges.filter(edge => keys.has(GraphEdgeKey.of(edge)) && edge.done !== request.done);
		if (changed.length === 0) {
			return;
		}

		this.history.push(this.snapshotOf(plan));
		changed.forEach(edge => edge.done = request.done);

		// Not dirty, like node done marks: the solver does not care what is built.
		this.commitEdit(plan, graph, false);
	}

	/** Leaves the dirty flag as is, like manual node drags. */
	private async relayoutGraph(): Promise<void>
	{
		if (this.actions.isCalculating()) {
			return;
		}
		const editable = this.editableGraph('Could not rearrange the graph');
		if (!editable) {
			return;
		}
		const {plan, graph} = editable;
		if (graph.nodes.length === 0) {
			return;
		}

		this.history.push(this.snapshotOf(plan));

		try {
			await this.plannerGraph.layout(graph.nodes, graph.edges, plan.settings.graph);
		} catch (err) {
			this.notifications.show('Could not rearrange the graph: ' + String(err));
			return;
		}

		this.plannerGraph.restore(this.graphContainerRef.nativeElement, graph);
		this.planManager.setGraph(plan.id, graph);
	}

	private applySubplanScale(request: SubplanScaleRequest): void
	{
		const editable = this.editableGraph('Could not resize the subplan');
		if (!editable) {
			return;
		}
		const {plan, graph} = editable;

		const node = graph.nodes.find(candidate => candidate.id === request.nodeId);
		if (!(node instanceof SubplanNode)) {
			return;
		}

		const snapshot = this.snapshotOf(plan);
		try {
			this.subplanScaler.scale(request.subplanId, request.factor);
		} catch (err) {
			this.notifications.show('Could not resize the subplan: ' + String(err));
			return;
		}
		this.history.push(snapshot);

		// A plan may place the same subplan more than once.
		let refreshed = this.refreshSubplanNodes(graph);
		// A size typed by hand is a decision: the next calculation of this plan must not resize it back.
		refreshed = {
			nodes: refreshed.nodes.map(candidate => candidate.id === node.id && candidate instanceof SubplanNode && candidate.sizing === 'follows'
				? this.subplanResolver.withSizing(candidate, 'fixed')
				: candidate),
			edges: refreshed.edges,
		};
		const resizedIds = refreshed.nodes
			.filter((candidate): candidate is SubplanNode => candidate instanceof SubplanNode && candidate.subplanId === request.subplanId)
			.map(candidate => candidate.id);
		const reconciled = resizedIds.reduce((current, id) => this.graphReconciler.reconcile(current, id), refreshed);

		this.commitEdit(plan, reconciled, true, this.keptSelectionOr(node.id));
	}

	private applySubplanSizing(request: SubplanSizingRequest): void
	{
		const editable = this.editableGraph('Could not change the subplan');
		if (!editable) {
			return;
		}
		const {plan, graph} = editable;
		const node = graph.nodes.find(candidate => candidate.id === request.nodeId);
		if (!(node instanceof SubplanNode) || node.sizing === request.sizing) {
			return;
		}
		this.history.push(this.snapshotOf(plan));
		const updated = this.subplanResolver.withSizing(node, request.sizing);
		const reconciled = this.graphReconciler.reconcile({
			nodes: graph.nodes.map(candidate => candidate === node ? updated : candidate),
			edges: graph.edges,
		}, updated.id);
		this.commitEdit(plan, reconciled, true, [updated.id]);
	}

	private applySubplanBuildCount(request: SubplanBuildCountRequest): void
	{
		const editable = this.editableGraph('Could not change the subplan');
		if (!editable) {
			return;
		}
		const {plan, graph} = editable;

		const node = graph.nodes.find(candidate => candidate.id === request.nodeId);
		if (!(node instanceof SubplanNode)) {
			return;
		}
		const updated = this.subplanResolver.withBuildCount(node, request.buildCount);
		if (updated === node) {
			return;
		}

		this.history.push(this.snapshotOf(plan));

		const withNode: Graph = {
			nodes: graph.nodes.map(candidate => candidate === node ? updated : candidate),
			edges: graph.edges,
		};
		const reconciled = this.graphReconciler.reconcile(withNode, updated.id);

		this.commitEdit(plan, reconciled, true, this.keptSelectionOr(updated.id));
	}

	private unpackSubplan(nodeId: string): void
	{
		const editable = this.editableGraph('Could not unpack subplan');
		if (!editable) {
			return;
		}
		const {plan, graph} = editable;
		const node = graph.nodes.find(n => n.id === nodeId);
		if (!(node instanceof SubplanNode)) {
			return;
		}
		const subplan = this.planManager.findPlan(node.subplanId);
		if (!subplan || subplan.parentPlanId !== plan.id) {
			this.notifications.show('This subplan no longer exists.');
			return;
		}

		let result: SubplanInlineResult;
		try {
			result = this.subplanInliner.inlined(graph, node, subplan);
		} catch (err) {
			this.notifications.show('Could not unpack subplan: ' + String(err));
			return;
		}

		this.history.push(this.snapshotOf(plan));
		this.planManager.dissolveSubplan(subplan.id, result.graph);
		this.plannerGraph.refresh(this.graphContainerRef.nativeElement, result.graph);
		this.plannerGraph.selectNodesById(result.nodeIds);
	}

	public closeAddNode(): void
	{
		this.addNodePositionSignal.set(null);
		this.pendingConnectSignal.set(null);
		this.addNodeSuggestedAmountSignal.set(null);
	}

	private restyleGraph(): void
	{
		const graph = this.reviveActiveGraph();
		if (!graph) {
			return;
		}
		this.plannerGraph.restore(this.graphContainerRef.nativeElement, graph, false);
	}

	public onAddNode(node: Node): void
	{
		if (this.planManager.activePlanReadOnly()) {
			return;
		}
		const position = this.addNodePositionSignal();
		const pending = this.pendingConnectSignal();
		this.closeAddNode();
		if (!position) {
			return;
		}

		if (!this.planManager.activePlan()) {
			this.startPlanWithNode(node, position);
			return;
		}
		const editable = this.editableGraph('Could not add node', true);
		if (!editable) {
			return;
		}
		const {plan, graph} = editable;

		this.history.push(this.snapshotOf(plan));

		const origin = pending ? graph.nodes.find(candidate => candidate.id === pending.nodeId) ?? null : null;
		this.placeAddedNode(node, position, origin, this.isVertical(this.graphLayout.resolve(plan.settings.graph).direction));

		const updated: Graph = {nodes: [...graph.nodes, node], edges: [...graph.edges]};
		const edge = pending ? this.connectingEdgeFor(updated, pending, node) : null;
		if (edge) {
			updated.edges.push(edge);
		}
		this.commitEdit(plan, updated, true, [node.id]);
	}

	/** Adding a node with no plan open starts one, so building by hand does not need New plan first. */
	private startPlanWithNode(node: Node, position: GraphPoint): void
	{
		const plan = this.planManager.createPlan('', this.planManager.activeFolderId());
		this.placeAddedNode(node, position, null, false);
		// The graph is set before the plan switch renders, so the render picks it up.
		this.planManager.setGraph(plan.id, {nodes: [node], edges: []}, true);
		this.keepViewportForPlanId = plan.id;
		this.planManager.setActivePlan(plan.id);
	}

	private isVertical(direction: GraphDirection): boolean
	{
		return direction === 'down' || direction === 'up';
	}

	/** For connect gestures the border facing the origin lands on the point, so the edge ends at the drop; plain adds center on it. */
	private placeAddedNode(node: Node, position: GraphPoint, origin: Node | null, verticalLayout: boolean): void
	{
		const size = this.plannerGraph.nodeSize(node);
		if (!origin) {
			node.x = position.x - size.width / 2;
			node.y = position.y - size.height / 2;
			return;
		}
		const originSize = this.plannerGraph.nodeSize(origin);
		if (verticalLayout) {
			node.x = position.x - size.width / 2;
			node.y = position.y >= origin.y + originSize.height / 2 ? position.y : position.y - size.height;
		} else {
			node.y = position.y - size.height / 2;
			node.x = position.x >= origin.x + originSize.width / 2 ? position.x : position.x - size.width;
		}
	}

	private connectingEdgeFor(graph: Graph, pending: GraphConnectToBlankRequest, added: Node): GraphEdge | null
	{
		if (!graph.nodes.some(node => node.id === pending.nodeId)) {
			return null;
		}
		const newNodeIos = pending.side === 'output' ? added.inputs : added.outputs;
		if (!newNodeIos.some(io => io.item.className === pending.itemClassName)) {
			return null;
		}
		const sourceId = pending.side === 'output' ? pending.nodeId : added.id;
		const targetId = pending.side === 'output' ? added.id : pending.nodeId;
		const amount = Math.min(
			this.graphReconciler.spareOutput(graph, sourceId, pending.itemClassName),
			this.graphReconciler.remainingDemand(graph, targetId, pending.itemClassName),
		);
		return {sourceId, targetId, itemClassName: pending.itemClassName, amount, done: false};
	}

	private createSubplanNode(position: GraphPoint): void
	{
		const editable = this.editableGraph('Could not create subplan', true);
		if (!editable) {
			return;
		}
		const {plan, graph} = editable;

		this.history.push(this.snapshotOf(plan));

		const subplan = this.planManager.createSubplan(this.defaultSubplanName(plan.id), plan.id);
		const node = new SubplanNode(crypto.randomUUID(), subplan.id, subplan.name, [], []);
		const size = this.plannerGraph.nodeSize(node);
		node.x = position.x - size.width / 2;
		node.y = position.y - size.height / 2;

		const updated: Graph = {nodes: [...graph.nodes, node], edges: graph.edges};
		this.plannerGraph.restore(this.graphContainerRef.nativeElement, updated, false);
		this.plannerGraph.selectNodeById(node.id);
		this.planManager.setGraph(plan.id, updated, true);
	}

	private async convertToSubplan(nodeIds: string[]): Promise<void>
	{
		const data = this.versionManager.activeVersionData();
		if (!data) {
			return;
		}
		const editable = this.editableGraph('Could not create subplan');
		if (!editable) {
			return;
		}
		const {plan, graph} = editable;

		const selectedIds = new Set(nodeIds);
		const selected = graph.nodes.filter(node => selectedIds.has(node.id));
		if (selected.length === 0 || selected.some(node => node instanceof SubplanNode)) {
			return;
		}

		const internal = graph.edges.filter(e => selectedIds.has(e.sourceId) && selectedIds.has(e.targetId));
		const inbound = graph.edges.filter(e => !selectedIds.has(e.sourceId) && selectedIds.has(e.targetId));
		const outbound = graph.edges.filter(e => selectedIds.has(e.sourceId) && !selectedIds.has(e.targetId));

		// Deep clones: layout repositions them, and the parent's instances must stay intact for the history snapshot.
		let subNodes: Node[];
		try {
			subNodes = this.planSerializer.reviveGraph(JSON.parse(JSON.stringify({nodes: selected, edges: []})) as Graph).nodes;
		} catch (err) {
			this.notifications.show('Could not create subplan: ' + String(err));
			return;
		}
		// Locks carry over as they were: the subplan gets requests and inputs for its boundary, so recalculating it rebuilds the rest.

		const boundaryNodes: Node[] = [];
		const boundaryEdges: GraphEdge[] = [];

		// The edges become the subplan's inputs and requests, so recalculating it rebuilds the same boundary.
		const inputs: PlanInput[] = [];
		const requests: ProductionRequest[] = [];
		GraphEdgeGroups.byItem(inbound).forEach((edges, itemClassName) => {
			const amount = edges.reduce((sum, e) => sum + e.amount, 0);
			const node = new InputNode(crypto.randomUUID(), amount, data.getItemByClassName(itemClassName));
			// Weightless: the parent supplies these, so the subplan's calculation should not try to avoid them.
			inputs.push({itemClassName, amount, weight: 0});
			boundaryNodes.push(node);
			edges.forEach(e => boundaryEdges.push({sourceId: node.id, targetId: e.targetId, itemClassName, amount: e.amount, done: e.done}));
		});

		GraphEdgeGroups.byItem(outbound).forEach((edges, itemClassName) => {
			const amount = edges.reduce((sum, e) => sum + e.amount, 0);
			const node = new ProductNode(crypto.randomUUID(), amount, data.getItemByClassName(itemClassName));
			requests.push({itemClassName, ratePerMinute: amount, mode: 'rate'});
			boundaryNodes.push(node);
			edges.forEach(e => boundaryEdges.push({sourceId: e.sourceId, targetId: node.id, itemClassName, amount: e.amount, done: e.done}));
		});

		const subGraph: Graph = {
			nodes: [...subNodes, ...boundaryNodes],
			edges: [...internal.map(e => ({...e, vertices: undefined, labelDistance: undefined})), ...GraphEdgeGroups.mergeParallel(boundaryEdges)],
		};
		try {
			await this.plannerGraph.layout(subGraph.nodes, subGraph.edges, plan.settings.graph);
		} catch (err) {
			this.notifications.show('Could not create subplan: ' + String(err));
			return;
		}

		this.history.push(this.snapshotOf(plan));

		const subplan = this.planManager.createSubplan(this.defaultSubplanName(plan.id), plan.id);
		this.planManager.setPlanContent(subplan.id, {graph: subGraph, requests, inputs});

		const io = this.subplanResolver.resolveGraph(subGraph);
		const subplanNode = new SubplanNode(crypto.randomUUID(), subplan.id, subplan.name, io.inputs, io.outputs);
		subplanNode.x = selected.reduce((sum, n) => sum + n.x, 0) / selected.length;
		subplanNode.y = selected.reduce((sum, n) => sum + n.y, 0) / selected.length;

		const retargeted = GraphEdgeGroups.mergeParallel([
			...inbound.map(e => ({...e, targetId: subplanNode.id})),
			...outbound.map(e => ({...e, sourceId: subplanNode.id})),
		]);
		const outside = graph.edges.filter(e => !selectedIds.has(e.sourceId) && !selectedIds.has(e.targetId));

		const parentGraph: Graph = {
			nodes: [...graph.nodes.filter(n => !selectedIds.has(n.id)), subplanNode],
			edges: [...outside, ...retargeted],
		};

		this.plannerGraph.restore(this.graphContainerRef.nativeElement, parentGraph, false);
		this.plannerGraph.selectNodeById(subplanNode.id);
		this.planManager.setGraph(plan.id, parentGraph, true);
	}

	private defaultSubplanName(parentPlanId: string): string
	{
		const names = new Set(this.planManager.plans()
			.filter(p => p.parentPlanId === parentPlanId)
			.map(p => p.name));
		if (!names.has('New Subplan')) {
			return 'New Subplan';
		}
		let counter = 2;
		while (names.has(`New Subplan ${counter}`)) {
			counter++;
		}
		return `New Subplan ${counter}`;
	}

	/** Returns the same instance when nothing changed. A subplan that now makes or needs something else marks the plan for recalculation. */
	private refreshSubplanNodes(graph: Graph, planId: string | null = null): Graph
	{
		const result = this.subplanSync.refreshed(graph);
		if (planId !== null && result.interfaceChanged) {
			this.planManager.setRecalculationNeeded([planId], true);
		}
		return result.graph;
	}

	private refreshScrubbedGraph(planIds: string[]): void
	{
		const plan = this.planManager.activePlan();
		let graph = plan !== null && planIds.includes(plan.id) ? this.reviveActiveGraph() : null;
		if (plan === null || graph === null) {
			return;
		}
		if (!this.planManager.isReadOnlyPlan(plan.id)) {
			const refreshed = this.refreshSubplanNodes(graph, plan.id);
			if (refreshed !== graph) {
				graph = refreshed;
				this.planManager.setGraph(plan.id, graph);
			}
		}
		this.plannerGraph.restore(this.graphContainerRef.nativeElement, graph, false);
	}

	private refreshRenderedSubplanNodes(): void
	{
		const plan = this.planManager.activePlan();
		// Renames reach every plan; only a canvas showing subplan nodes has names to update.
		const graph = plan !== null && RawGraphReader.subplanNodes(plan.graph).length > 0 ? this.reviveActiveGraph() : null;
		if (plan === null || graph === null) {
			return;
		}

		const refreshed = this.refreshSubplanNodes(graph, plan.id);
		if (refreshed === graph && graph === plan.graph) {
			return;
		}
		this.planManager.setGraph(plan.id, refreshed);
		this.plannerGraph.restore(this.graphContainerRef.nativeElement, refreshed, false);
	}

	private renderPlan(plan: Plan | null): void
	{
		this.history.clear();
		const keepViewport = plan !== null && plan.id === this.keepViewportForPlanId;
		this.keepViewportForPlanId = null;
		if (!plan) {
			// An empty canvas still takes right-click and double-click, so a node added there starts a plan.
			this.renderedPlanId = null;
			this.plannerGraph.readOnly = false;
			this.plannerGraph.restore(this.graphContainerRef.nativeElement, {nodes: [], edges: []});
			return;
		}
		// Read-only plans render as saved: their subplans share the read-only store, and nothing is written back.
		const readOnly = this.planManager.isReadOnlyPlan(plan.id);
		this.plannerGraph.readOnly = readOnly;
		if (!plan.graph) {
			this.renderedPlanId = plan.id;
			this.plannerGraph.restore(this.graphContainerRef.nativeElement, {nodes: [], edges: []});
			return;
		}

		let graph: Graph;
		try {
			graph = this.planSerializer.reviveGraph(plan.graph);
		} catch (err) {
			console.error('Failed to revive plan graph:', err);
			this.renderedPlanId = plan.id;
			this.plannerGraph.clear();
			return;
		}

		if (!readOnly) {
			graph = this.refreshSubplanNodes(graph, plan.id);
		}

		this.renderedPlanId = plan.id;
		if (!readOnly && graph !== plan.graph) {
			this.planManager.setGraph(plan.id, graph);
		}
		this.plannerGraph.restore(this.graphContainerRef.nativeElement, graph, !keepViewport);
	}

	private calculate(): void
	{
		if (this.planManager.activePlanReadOnly()) return;
		const plan = this.planManager.activePlan();
		if (!plan) return;
		if (this.actions.isCalculating()) {
			if (this.modeOf(plan) !== 'automatic') return;
			this.cancelCalculation();
		}
		const validRequests = plan.requests.filter(r => r.itemClassName !== '');

		// Append mode's island is self-contained by design, so no locks.
		const existing = this.existingGraph(plan);
		const lockedNodes = this.modeOf(plan) === 'manual-append'
			? []
			: existing?.nodes.filter(node => node.locked) ?? [];

		if (validRequests.length === 0 && lockedNodes.length === 0) return;

		let result$;
		try {
			result$ = this.productionSolver.solve({...plan, requests: validRequests}, lockedNodes);
		} catch (err) {
			if (err instanceof SolveSettingsError) {
				this.actions.setSettingsProblem(err);
			} else {
				this.actions.setSolveError('error', 'Could not start the calculation: ' + String(err) + '. This is a bug, please tell me on Discord.');
			}
			return;
		}

		this.actions.setCalculating(true);
		this.actions.setSolveError(null);
		this.calcSubscription = result$.pipe(finalize(() => this.actions.setCalculating(false))).subscribe({
			next: result => {
				if (result.status !== 'Optimal') {
					this.actions.setSolveError('no solution');
					this.explainSolveFailure({...plan, requests: validRequests}, lockedNodes);
					return;
				}
				this.history.push(this.snapshotOf(plan));
				// Locked nodes keep their ids, so a node being edited in the Inspector stays selected through the recalculation.
				const selectedIds = this.plannerGraph.selectedNodes().map(selected => selected.id);
				void this.applyResult(plan, result, existing).then(graph => {
					const kept = selectedIds.filter(id => graph.nodes.some(node => node.id === id));
					if (kept.length > 0) {
						this.plannerGraph.selectNodesById(kept);
					}
					this.renderedPlanId = plan.id;
					this.planManager.setGraph(plan.id, graph, false);
					// Undefined clears stale maximise results.
					this.planManager.setAchievedMaximums(plan.id, result.achievedMaximums);
					// Asked only once there is a result worth keeping, never on the way in.
					if (graph.nodes.length > 0) {
						this.signInPrompt.maybePrompt();
					}
				}).catch(err => {
					this.actions.setSolveError('error', 'Could not draw the graph: ' + String(err) + '. This is a bug, please tell me on Discord.');
				});
			},
			error: err => {
				if (err instanceof SolveSettingsError) {
					this.actions.setSettingsProblem(err);
					return;
				}
				console.error('Solver error:', err);
				this.actions.setSolveError('error', 'Calculation failed: ' + String(err instanceof Error ? err.message : err));
			},
		});
	}

	/** Unsubscribing kills the solver worker. */
	private cancelCalculation(): void
	{
		this.calcSubscription?.unsubscribe();
		this.calcSubscription = null;
	}

	private explainSolveFailure(plan: Plan, lockedNodes: Node[]): void
	{
		this.subscription.add(
			this.productionSolver.diagnoseFailure(plan, lockedNodes).subscribe(message => {
				const hint = lockedNodes.length > 0 ? ' Locked nodes also limit what is possible.' : '';
				this.actions.setSolveError('no solution', message + hint);
			}),
		);
	}

	/**
	 * The view (zoom and position) is kept unless the result would leave nothing on screen. Node positions are kept
	 * whenever the result has exactly the nodes the graph already has (only the numbers moved); otherwise it is laid out again.
	 */
	private async applyResult(plan: Plan, result: SolverResponse, solvedGraph: Graph | null): Promise<Graph>
	{
		const container = this.graphContainerRef.nativeElement;
		// Subplans the calculation resized or picked copies of come in with their new interface before the graph is put together.
		const existing = solvedGraph === null ? null : this.subplanSizes.apply(solvedGraph, result.subplanSizes).graph;
		const mode = this.modeOf(plan);
		const hasLocks = existing?.nodes.some(node => node.locked) ?? false;
		const fit = existing ? 'if-lost' : true;

		if (existing && mode === 'manual-append') {
			const additionEdges = this.edgeBuilder.build(result.nodes);
			await this.plannerGraph.layout(result.nodes, additionEdges, plan.settings.graph);
			const graph = this.graphComposer.append(existing, {nodes: result.nodes, edges: additionEdges});
			this.plannerGraph.restore(container, graph, fit);
			return graph;
		}

		const autoDone = this.settings.graph().autoDoneConnections;

		if (existing && mode === 'manual-upgrade') {
			const merged = this.graphComposer.merge(existing, result.nodes);
			if (merged.newNodes.length > 0) {
				await this.plannerGraph.layout(merged.newNodes, merged.edges, plan.settings.graph);
				this.graphComposer.offsetBelow(merged.newNodes, merged.edges, existing.nodes);
			}
			const graph: Graph = {nodes: merged.nodes, edges: merged.edges};
			this.graphComposer.carryEdgeDone(existing, graph, autoDone);
			this.plannerGraph.restore(container, graph, fit);
			return graph;
		}

		this.graphComposer.carryDone(existing, result.nodes);

		if (existing && result.nodes.length > 0) {
			const rebuilt = this.graphComposer.rebuild(existing, result.nodes);
			// Every node found its counterpart and none went missing, so the user's arrangement still fits.
			const sameNodes = rebuilt.newNodes.length === 0 && rebuilt.nodes.length === existing.nodes.length;
			if (sameNodes || hasLocks) {
				if (!sameNodes) {
					await this.plannerGraph.layout(rebuilt.nodes, rebuilt.edges, plan.settings.graph);
				}
				const graph: Graph = {nodes: rebuilt.nodes, edges: rebuilt.edges};
				this.graphComposer.carryEdgeDone(existing, graph, autoDone);
				this.plannerGraph.restore(container, graph, fit);
				return graph;
			}
		}

		if (result.nodes.length === 0) {
			return this.plannerGraph.render(container, result, plan.settings.graph);
		}
		const edges = this.edgeBuilder.build(result.nodes);
		await this.plannerGraph.layout(result.nodes, edges, plan.settings.graph);
		const graph: Graph = {nodes: result.nodes, edges};
		this.graphComposer.carryEdgeDone(existing, graph, autoDone);
		this.plannerGraph.restore(container, graph, fit);
		return graph;
	}

	private existingGraph(plan: Plan): Graph | null
	{
		if (!plan.graph || plan.graph.nodes.length === 0) {
			return null;
		}
		try {
			return this.planSerializer.reviveGraph(plan.graph);
		} catch (err) {
			console.error('Failed to revive plan graph, calculating fresh:', err);
			return null;
		}
	}

	/** Plans saved before calculation modes existed have none. */
	private modeOf(plan: Plan): CalculationMode
	{
		return plan.settings.calculationMode ?? 'automatic';
	}

}
