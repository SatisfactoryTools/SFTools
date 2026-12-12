import {effect, Injectable, OnDestroy, Signal, signal, untracked} from '@angular/core';
import {toObservable} from '@angular/core/rxjs-interop';
import {GraphFitView} from '@src/Components/Planner/Canvas/GraphFitView';
import {Cell, Edge as X6Edge, EdgeToolNativeItem, EdgeView, Export, Graph as X6Graph, Selection} from '@antv/x6';
import type {Handle as VertexHandle} from '@antv/x6/lib/registry/tool/vertices';
import type {NodeMetadata} from '@antv/x6/lib/model/node';
import {Observable, Subject} from 'rxjs';
import {skip} from 'rxjs/operators';
import {AttrsBySelector} from '@src/Components/Planner/AttrsBySelector';
import {BoxSize} from '@src/Components/Planner/Canvas/BoxSize';
import {CanvasClasses} from '@src/Components/Planner/Canvas/CanvasClasses';
import {CanvasStyle} from '@src/Components/Planner/Canvas/CanvasStyle';
import {CanvasZ} from '@src/Components/Planner/Canvas/CanvasZ';
import {CellZOrder} from '@src/Components/Planner/Canvas/CellZOrder';
import {EdgeLabelDragController} from '@src/Components/Planner/Canvas/EdgeLabelDragController';
import {ElkGraphLayouter} from '@src/Components/Planner/Canvas/ElkGraphLayouter';
import {GraphSvgExporter} from '@src/Components/Planner/Canvas/GraphSvgExporter';
import {GraphTooltipPresenter} from '@src/Components/Planner/Canvas/GraphTooltipPresenter';
import {NodeHoverTooltipPresenter} from '@src/Components/Planner/Canvas/NodeHoverTooltipPresenter';
import {NodeGeometry} from '@src/Components/Planner/Canvas/NodeGeometry';
import {PlannerEdgePresenter} from '@src/Components/Planner/Canvas/PlannerEdgePresenter';
import {PlannerNodePresenter} from '@src/Components/Planner/Canvas/PlannerNodePresenter';
import {PlannerShapeRegistry} from '@src/Components/Planner/Canvas/PlannerShapeRegistry';
import {PortConnectController} from '@src/Components/Planner/Canvas/PortConnectController';
import {PortIds} from '@src/Components/Planner/Canvas/PortIds';
import {PlannerContextMenuService} from '@src/Components/Planner/ContextMenu/PlannerContextMenuService';
import {GraphContextMenuRequest} from '@src/Components/Planner/GraphContextMenuRequest';
import {GraphLayoutLockService} from '@src/Components/Planner/GraphLayoutLockService';
import {GraphTouchGestures} from '@src/Components/Planner/GraphTouchGestures';
import {PanelLayoutService} from '@src/Components/Planner/Panel/PanelLayoutService';
import {PlannerActionsService} from '@src/Components/Planner/PlannerActionsService';
import {NodeTooltipContent} from '@src/Components/Planner/Tooltip/NodeTooltipContent';
import {PlannerNodeTooltipService} from '@src/Components/Planner/Tooltip/PlannerNodeTooltipService';
import {GraphSvgSnapshot} from '@src/Model/Export/GraphSvgSnapshot';
import {Graph} from '@src/Model/Planner/Graph/Graph';
import {GraphEdge} from '@src/Model/Planner/Graph/GraphEdge';
import {GraphEdgeBuilder} from '@src/Model/Planner/Graph/GraphEdgeBuilder';
import {GraphEdgeKey} from '@src/Model/Planner/Graph/GraphEdgeKey';
import {GraphNodeWarnings} from '@src/Model/Planner/Graph/GraphNodeWarnings';
import {GraphPoint} from '@src/Model/Planner/Graph/GraphPoint';
import {GraphReconciler} from '@src/Model/Planner/Graph/GraphReconciler';
import {GraphWarningEntry} from '@src/Model/Planner/Graph/GraphWarningEntry';
import {GraphLayoutSettings} from '@src/Model/Planner/GraphLayoutSettings';
import {PlanManager} from '@src/Model/Planner/PlanManager';
import {Node} from '@src/Model/Planner/Solver/Response/Node';
import {ProductNode} from '@src/Model/Planner/Solver/Response/ProductNode';
import {SolverResponse} from '@src/Model/Planner/Solver/Response/SolverResponse';
import {SubplanNode} from '@src/Model/Planner/Solver/Response/SubplanNode';
import {SettingsManager} from '@src/Model/Settings/SettingsManager';

@Injectable()
export class PlannerGraphService implements OnDestroy
{

	private static readonly ZOOMED_OUT_SCALE = 0.53;
	/** The smallest readable on-screen text: zoomed-out node names grow to it, and automatic fits never zoom out past where they reach it. */
	private static readonly LABEL_MIN_PX = 11;
	private static readonly EDGE_TEXT_MIN_PX = 7;
	private static readonly NODE_TOOLTIP_DELAY = 400;
	// Fitting a plan with one or a few nodes would otherwise blow them up to fill the canvas.
	private static readonly FIT_MAX_SCALE = 1;
	private static readonly FIT_PADDING = 40;
	private static readonly CORNER_PREVIEW_SNAP = 10;
	private static readonly CONNECT_SNAP_RADIUS = 30;

	public readOnly = false;

	/** The last calculation failed: the canvas shows the last result that worked, to look at but not to edit. */
	public editingBlocked = false;

	private x6Graph: X6Graph | null = null;
	private touchGestures: GraphTouchGestures | null = null;
	private touchUsed = false;
	private suppressNativeContextMenuUntil = 0;
	private selection: Selection | null = null;
	private cornerPreview: SVGCircleElement | null = null;
	private hoveredEdgeView: EdgeView | null = null;
	private touchedEdgeId: string | null = null;
	private hoverMoveTarget: HTMLElement | null = null;
	private readonly edgeHoverListener = (e: MouseEvent) => this.onEdgeHoverMove(e);
	private readonly warningOverListener = (e: MouseEvent) => this.onWarningHover(e);
	private readonly warningOutListener = (e: MouseEvent) => this.onWarningOut(e);
	// Firefox fires blur synchronously when rendering removes the focused element, where the signal write throws NG0600.
	private readonly tooltipDismissListener = () => untracked(() => {
		this.hideTooltip();
		this.labelDrag.setHovered(null);
		// x6 swallows mouseleave mid-press. Taps excepted: lifting the finger ends the synthetic pointer and would drop the handles.
		if (this.touchedEdgeId === null) {
			this.endEdgeHover();
		}
	});
	// x6 reads the pointer position off the legacy wheel events and throws on synthetic ones that carry none.
	private readonly wheelGuardListener = (e: Event) => {
		if (typeof (e as MouseEvent).clientX !== 'number') {
			e.stopPropagation();
		}
	};
	/** Alt-tab loses hover state, so the anchor's mouseout may never fire. */
	private tooltipAnchor: Element | null = null;
	private nodeTooltipTimer: ReturnType<typeof setTimeout> | null = null;
	/** Touch and pen hovers come from taps and long presses, which already select or drag; only a mouse gets the node tooltip. */
	private lastPointerType = 'mouse';
	private readonly pointerListener = (e: PointerEvent) => {
		this.lastPointerType = e.pointerType;
		if (e.type === 'pointerdown') {
			this.hideNodeTooltip();
			// x6 keeps the press from moving focus, so canvas keys would still go to the last focused button.
			this.x6Graph?.container.focus({preventScroll: true});
		}
	};

	private rubberbandStart: GraphPoint | null = null;
	private readonly selectedVertexMap = new Map<string, number[]>();
	private vertexHighlights: SVGCircleElement[] = [];
	private vertexDragAnchorId: string | null = null;
	private readonly nodeById = new Map<string, Node>();
	private selectedEdgeKey: string | null = null;
	private readonly edgeById = new Map<string, GraphEdge>();
	private readonly zOrder = new CellZOrder(() => this.x6Graph !== null);
	private readonly labelDrag: EdgeLabelDragController;
	private parallelOffsets = new Map<GraphEdge, GraphPoint>();

	private readonly selectedNodesSignal = signal<Node[]>([]);
	public readonly selectedNodes: Signal<Node[]> = this.selectedNodesSignal.asReadonly();

	private readonly selectedEdgeSignal = signal<GraphEdge | null>(null);
	public readonly selectedEdge: Signal<GraphEdge | null> = this.selectedEdgeSignal.asReadonly();

	private readonly simplifiedSignal = signal(false);
	/** The zoomed-out view (names, counts and item icons only) is showing. */
	public readonly simplified: Signal<boolean> = this.simplifiedSignal.asReadonly();

	private readonly warningEntriesSignal = signal<GraphWarningEntry[]>([]);
	public readonly warningEntries: Signal<GraphWarningEntry[]> = this.warningEntriesSignal.asReadonly();

	private readonly contextMenuSubject = new Subject<GraphContextMenuRequest>();
	public readonly contextMenuRequests: Observable<GraphContextMenuRequest> = this.contextMenuSubject.asObservable();

	private readonly graphChangedSubject = new Subject<void>();
	public readonly graphChanges: Observable<void> = this.graphChangedSubject.asObservable();

	private warningsById = new Map<string, GraphNodeWarnings>();

	/** What each node looked like when drawn: edits often mutate the very instances the canvas holds, so a reference compare would miss them. */
	private readonly renderedNodeKeys = new Map<string, string>();

	/** x6 queues view removal by cell id, so an id removed and re-added in one batch leaves its old element behind; every edge render gets fresh ids. */
	private edgeGeneration = 0;

	private readonly connectGesture: PortConnectController;

	private lastFit: GraphFitView | null = null;
	private fitGraph: Graph | null = null;
	private refitFrame: number | null = null;
	private containerResizeObserver: ResizeObserver | null = null;

	public constructor(
		private readonly panelLayout: PanelLayoutService,
		private readonly edgeBuilder: GraphEdgeBuilder,
		private readonly reconciler: GraphReconciler,
		private readonly nodeTooltip: PlannerNodeTooltipService,
		private readonly actions: PlannerActionsService,
		private readonly settings: SettingsManager,
		private readonly contextMenu: PlannerContextMenuService,
		private readonly layoutLock: GraphLayoutLockService,
		private readonly nodePresenter: PlannerNodePresenter,
		private readonly edgePresenter: PlannerEdgePresenter,
		private readonly layouter: ElkGraphLayouter,
		private readonly tooltips: GraphTooltipPresenter,
		private readonly exporter: GraphSvgExporter,
		private readonly hoverTooltips: NodeHoverTooltipPresenter,
		private readonly planManager: PlanManager,
	)
	{
		toObservable(layoutLock.locked).pipe(skip(1)).subscribe(locked => this.onLayoutLockChanged(locked));
		effect(() => {
			this.panelLayout.canvasInsets();
			untracked(() => this.scheduleRefit());
		});
		this.labelDrag = new EdgeLabelDragController({
			modelEdge: cellId => this.edgeById.get(cellId),
			layoutFrozen: () => this.layoutFrozen(),
			selectEdge: cellId => this.selectEdgeCell(cellId),
			commitLabelDistance: (cellId, distance) => this.commitLabelDistance(cellId, distance),
			closeContextMenu: () => this.contextMenu.close(),
			hideCornerPreview: () => this.hideCornerPreview(),
			// focusPanel, not openPanel: an inspector hidden behind another tab must come to the front.
			openInspector: () => this.panelLayout.focusPanel('inspector'),
		});
		this.connectGesture = new PortConnectController({
			graph: () => this.x6Graph,
			nodes: () => this.nodeById,
			hasEdge: (sourceId, targetId, itemClassName) => this.cellIdOf({sourceId, targetId, itemClassName}) !== null,
			hideTooltip: () => this.hideTooltip(),
			hideCornerPreview: () => this.hideCornerPreview(),
		}, actions);
	}

	public async render(container: HTMLElement, response: SolverResponse, settings?: GraphLayoutSettings): Promise<Graph>
	{
		if (response.nodes.length === 0) {
			this.createGraph(container);
			return {nodes: [], edges: []};
		}

		const edges = this.edgeBuilder.build(response.nodes);
		await this.layout(response.nodes, edges, settings);
		const graph: Graph = {nodes: response.nodes, edges};
		this.restore(container, graph);
		return graph;
	}

	public layout(nodes: Node[], edges: GraphEdge[], layoutSettings?: GraphLayoutSettings): Promise<void>
	{
		return this.layouter.layout(nodes, edges, layoutSettings);
	}

	/** 'if-lost' keeps the current view unless no node would be visible in it, then fits like true. */
	public restore(container: HTMLElement, graph: Graph, fit: boolean | 'if-lost' = true): void
	{
		const previous = this.x6Graph && fit !== true
			? {zoom: this.x6Graph.zoom(), translate: this.x6Graph.translate()}
			: null;

		this.warningsById = this.reconciler.computeWarnings(graph);
		const x6Graph = this.createGraph(container);

		this.parallelOffsets = this.edgePresenter.parallelOffsets(graph);
		this.edgeGeneration++;

		graph.nodes.forEach(node => this.addNode(x6Graph, node));
		this.rememberRendered(graph.nodes);
		this.addEdges(x6Graph, graph);
		this.warningEntriesSignal.set(this.tooltips.warningEntries(graph, this.warningsById));
		// Edges are rebuilt on every render, so a selected one is found again by its endpoints and item.
		this.reselectEdge(x6Graph);

		if (previous) {
			x6Graph.zoom(previous.zoom, {absolute: true});
			x6Graph.translate(previous.translate.tx, previous.translate.ty);
			if (fit === 'if-lost' && !this.anyNodeVisible(x6Graph)) {
				this.autoFit(x6Graph, graph);
				this.rememberFit(x6Graph, false);
			}
		} else {
			this.autoFit(x6Graph, graph);
			this.rememberFit(x6Graph, false);
		}
		this.fitGraph = graph;
		this.trackNodeMoves(x6Graph, graph.nodes);
		this.updateCanvasLabel(graph);
	}

	/**
	 * Applies an edit to the canvas in place: only nodes whose data or warnings changed are updated, and they keep
	 * their x6 cell, so nothing flashes. Connections are re-created. Settings-driven restyles still need restore().
	 */
	public refresh(container: HTMLElement, graph: Graph): void
	{
		const x6Graph = this.x6Graph;
		if (!x6Graph || x6Graph.container !== container) {
			this.restore(container, graph, false);
			return;
		}
		this.fitGraph = graph;

		this.resetPointerState();

		this.warningsById = this.reconciler.computeWarnings(graph);
		this.parallelOffsets = this.edgePresenter.parallelOffsets(graph);
		const nodeIds = new Set(graph.nodes.map(node => node.id));

		const kindChanged = graph.nodes.some(node => {
			const previous = this.nodeById.get(node.id);
			return previous !== undefined && (previous instanceof SubplanNode) !== (node instanceof SubplanNode);
		});
		if (kindChanged) {
			this.restore(container, graph, false);
			return;
		}

		this.edgeGeneration++;
		x6Graph.batchUpdate(() => {
			x6Graph.getEdges().forEach(edge => x6Graph.removeCell(edge));
			this.edgeById.clear();
			x6Graph.getNodes().forEach(cell => {
				if (!nodeIds.has(cell.id)) {
					x6Graph.removeCell(cell);
				}
			});
			graph.nodes.forEach(node => {
				const cell = x6Graph.getCellById(node.id);
				if (!cell?.isNode() || this.nodeChanged(node)) {
					this.addNode(x6Graph, node);
				} else if (cell.getPosition().x !== node.x || cell.getPosition().y !== node.y) {
					cell.setPosition(node.x, node.y);
				}
			});
			this.addEdges(x6Graph, graph);
		});

		this.rememberRendered(graph.nodes);
		this.nodeById.clear();
		graph.nodes.forEach(node => this.nodeById.set(node.id, node));
		this.updateCanvasLabel(graph);
		this.warningEntriesSignal.set(this.tooltips.warningEntries(graph, this.warningsById));
		this.reselectEdge(x6Graph);
		// Selecting the same cells again fires no change, so the Inspector would keep showing the replaced node objects.
		const selected = this.selectedNodesSignal();
		if (selected.some(node => this.nodeById.has(node.id) && this.nodeById.get(node.id) !== node)) {
			this.selectedNodesSignal.set(selected
				.map(node => this.nodeById.get(node.id))
				.filter((node): node is Node => node !== undefined));
		}
	}

	public clear(): void
	{
		this.lastFit = null;
		this.fitGraph = null;
		this.containerResizeObserver?.disconnect();
		this.containerResizeObserver = null;
		this.resetPointerState();
		this.connectGesture.reset();
		this.hoverMoveTarget?.classList.remove('pg-connecting');
		this.detachContainer();
		this.x6Graph?.dispose();
		this.x6Graph = null;
		this.renderedNodeKeys.clear();
		this.selection = null;
		this.warningsById = new Map();
		this.selectedNodesSignal.set([]);
		this.selectedEdgeKey = null;
		this.selectedEdgeSignal.set(null);
		this.warningEntriesSignal.set([]);
	}

	public nodeSize(node: Node): BoxSize
	{
		return this.nodePresenter.sizeFor(node);
	}

	public selectNodeById(id: string): void
	{
		const cell = this.x6Graph?.getCellById(id);
		if (cell?.isNode()) {
			this.selection?.reset(cell);
		}
	}

	public selectNodesById(ids: string[]): void
	{
		const cells: Cell[] = [];
		ids.forEach(id => {
			const cell = this.x6Graph?.getCellById(id);
			if (cell?.isNode()) {
				cells.push(cell);
			}
		});
		this.selection?.reset(cells);
	}

	public nodeOf(id: string): Node | null
	{
		return this.nodeById.get(id) ?? null;
	}

	public selectEdge(edge: GraphEdge): void
	{
		const cellId = this.cellIdOf(edge);
		if (cellId !== null) {
			this.selectEdgeCell(cellId);
		}
	}

	public clearEdgeSelection(): void
	{
		if (this.selectedEdgeKey === null) {
			return;
		}
		this.selectedEdgeKey = null;
		this.selectedEdgeSignal.set(null);
		this.x6Graph?.getEdges().forEach(edge => this.applyEdgeStyle(edge));
	}

	public focusNode(id: string): void
	{
		const x6Graph = this.x6Graph;
		const cell = x6Graph?.getCellById(id);
		if (!x6Graph || !cell?.isNode()) {
			return;
		}
		if (x6Graph.zoom() < 0.8) {
			x6Graph.zoom(0.8, {absolute: true});
		}
		x6Graph.centerCell(cell);
		const insets = this.panelLayout.canvasInsets();
		x6Graph.translateBy((insets.left - insets.right) / 2, (insets.top - insets.bottom) / 2);
		this.selection?.reset(cell);
	}

	/** Several nodes are fitted into the visible area (never zoomed past 1:1 or the current zoom); one node keeps focusNode's behaviour. */
	public focusNodes(ids: string[]): void
	{
		const x6Graph = this.x6Graph;
		if (!x6Graph) {
			return;
		}
		const cells = ids
			.map(id => x6Graph.getCellById(id))
			.filter((cell): cell is Cell => cell !== null && cell.isNode());
		if (cells.length === 0) {
			return;
		}
		if (cells.length === 1) {
			this.focusNode(cells[0].id);
			return;
		}
		const padding = this.visiblePadding();
		x6Graph.zoomToRect(x6Graph.getCellsBBox(cells) ?? cells[0].getBBox(), {padding, maxScale: Math.max(1, x6Graph.zoom())});
		x6Graph.translateBy((padding.left - padding.right) / 2, (padding.top - padding.bottom) / 2);
		this.selection?.reset(cells);
	}

	public canvasCenter(): GraphPoint
	{
		if (!this.x6Graph) {
			return {x: 0, y: 0};
		}
		const box = this.x6Graph.container.getBoundingClientRect();
		const insets = this.panelLayout.canvasInsets();
		return this.x6Graph.clientToLocal(
			box.left + (insets.left + box.width - insets.right) / 2,
			box.top + (insets.top + box.height - insets.bottom) / 2,
		);
	}

	public zoomIn(): void
	{
		this.x6Graph?.zoom(0.2);
	}

	public zoomOut(): void
	{
		this.x6Graph?.zoom(-0.2);
	}

	/** The explicit Fit action: always the whole graph, however small that makes it. */
	public zoomFit(): void
	{
		if (this.x6Graph) {
			this.zoomToVisibleArea(this.x6Graph);
			this.rememberFit(this.x6Graph, true);
		}
	}

	private rememberFit(x6Graph: X6Graph, whole: boolean): void
	{
		const translate = x6Graph.translate();
		this.lastFit = {zoom: x6Graph.zoom(), tx: translate.tx, ty: translate.ty, whole};
	}

	private scheduleRefit(): void
	{
		if (this.refitFrame !== null) {
			return;
		}
		this.refitFrame = requestAnimationFrame(() => {
			this.refitFrame = null;
			this.refitIfUntouched();
		});
	}

	/** A panel opened, closed or resized: the fitted view follows the free area, unless the user has moved it since. */
	private refitIfUntouched(): void
	{
		const x6Graph = this.x6Graph;
		const fit = this.lastFit;
		if (!x6Graph || !fit || !this.fitGraph) {
			return;
		}
		const translate = x6Graph.translate();
		if (Math.abs(x6Graph.zoom() - fit.zoom) > 1e-6 || Math.abs(translate.tx - fit.tx) > 0.5 || Math.abs(translate.ty - fit.ty) > 0.5) {
			this.lastFit = null;
			return;
		}
		if (fit.whole) {
			this.zoomToVisibleArea(x6Graph);
		} else {
			this.autoFit(x6Graph, this.fitGraph);
		}
		this.rememberFit(x6Graph, fit.whole);
	}

	/** The zoom below which the simplified view shows, as a percentage for the zoom controls. */
	public simplifiedBelowPercent(): number
	{
		return Math.round(PlannerGraphService.ZOOMED_OUT_SCALE / this.settings.graph().nodeScale * 100);
	}

	public selectAll(): void
	{
		const x6Graph = this.x6Graph;
		if (x6Graph) {
			this.selection?.reset(x6Graph.getNodes());
		}
	}

	public nodes(): Node[]
	{
		return [...this.nodeById.values()];
	}

	public displayName(node: Node): string
	{
		return this.nodePresenter.displayName(node);
	}

	/** Keyboard focus on the canvas, so the canvas keys (I, Enter, Delete…) act on what was just shown instead of the button that showed it. */
	public focusCanvas(): void
	{
		this.x6Graph?.container.focus({preventScroll: true});
	}

	/** Copying the canvas with its computed styles is the slow part of an export, so the window takes this once and cuts every file and preview from it. */
	public async exportSnapshot(): Promise<GraphSvgSnapshot | null>
	{
		if (this.x6Graph === null) {
			return null;
		}
		return this.exporter.snapshot(this.x6Graph, cellId => {
			const modelNode = this.nodeById.get(cellId);
			return modelNode ? this.bodyStroke(modelNode) : null;
		});
	}

	/** The inspector's ⋮ button: the menu a right-click on the selection opens, for touch screens where a long press is unreliable. */
	public openSelectionMenu(clientX: number, clientY: number): void
	{
		const local = this.x6Graph?.clientToLocal(clientX, clientY) ?? {x: 0, y: 0};
		const edge = this.selectedEdgeSignal();
		if (edge !== null) {
			this.contextMenuSubject.next({clientX, clientY, local, nodes: [], edge, inInspector: true});
			return;
		}
		const nodes = this.selectedNodesSignal();
		if (nodes.length > 0) {
			this.contextMenuSubject.next({clientX, clientY, local, nodes, inInspector: true});
		}
	}

	public ngOnDestroy(): void
	{
		if (this.refitFrame !== null) {
			cancelAnimationFrame(this.refitFrame);
		}
		this.touchGestures?.detach();
		this.touchGestures = null;
		this.clear();
	}

	private rememberRendered(nodes: Node[]): void
	{
		this.renderedNodeKeys.clear();
		nodes.forEach(node => this.renderedNodeKeys.set(node.id, this.renderKey(node)));
	}

	/** Position is left out: it is compared against the cell itself, and drags already move the cell. */
	private renderKey(node: Node): string
	{
		const {x, y, ...data} = node.toJSON() as Record<string, unknown>;
		return JSON.stringify([data, this.warningsById.get(node.id) ?? null]);
	}

	/** Subplan nodes render their subplan's current IO, which their own data does not show, so they are always updated. */
	private nodeChanged(node: Node): boolean
	{
		return node instanceof SubplanNode || this.renderedNodeKeys.get(node.id) !== this.renderKey(node);
	}

	private addNode(x6Graph: X6Graph, node: Node): void
	{
		this.placeNode(x6Graph, this.nodePresenter.metadata(node, this.warningsById.get(node.id), this.readOnly));
	}

	/**
	 * An existing cell (same id) is rewritten prop by prop, never removed and re-added: see edgeGeneration.
	 * The props come from a detached node so the shape's default attrs are merged in, as addNode would.
	 */
	private placeNode(x6Graph: X6Graph, metadata: NodeMetadata): void
	{
		const existing = metadata.id ? x6Graph.getCellById(metadata.id) : null;
		if (!existing) {
			x6Graph.addNode(metadata);
			return;
		}
		const fresh = x6Graph.createNode(metadata);
		const props = fresh.getProp() as Record<string, unknown>;
		// x6 only writes the attributes it is given, so one that went away (a done fade, say) must be cleared explicitly.
		props['attrs'] = this.withClearedAttrs(existing.getAttrs() as AttrsBySelector, (props['attrs'] ?? {}) as AttrsBySelector);
		Object.entries(props).forEach(([key, value]) => {
			if (key !== 'id' && key !== 'shape') {
				existing.prop(key, value, {rewrite: true});
			}
		});
		fresh.dispose();
	}

	private withClearedAttrs(previous: AttrsBySelector, next: AttrsBySelector): AttrsBySelector
	{
		const merged: AttrsBySelector = {...next};
		Object.entries(previous).forEach(([selector, attrs]) => {
			const kept = {...(merged[selector] ?? {})};
			Object.keys(attrs ?? {}).forEach(name => {
				if (!(name in kept)) {
					kept[name] = null;
				}
			});
			merged[selector] = kept;
		});
		return merged;
	}

	/** A saved edge whose node is gone would make x6 throw in its async render. */
	private addEdges(x6Graph: X6Graph, graph: Graph): void
	{
		const nodeIds = new Set(graph.nodes.map(node => node.id));
		graph.edges.forEach((edge, i) => {
			if (nodeIds.has(edge.sourceId) && nodeIds.has(edge.targetId)) {
				const id = `edge-${this.edgeGeneration}-${i}`;
				this.edgeById.set(id, edge);
				x6Graph.addEdge(this.edgePresenter.metadata(edge, id, this.parallelOffsets.get(edge)));
			}
		});
	}

	private bodyStroke(node: Node): string
	{
		return this.nodePresenter.styleFor(node, this.warningsById.get(node.id)).bodyStroke;
	}

	private selectEdgeCell(cellId: string): void
	{
		const modelEdge = this.edgeById.get(cellId);
		if (!modelEdge || !this.x6Graph) {
			return;
		}
		this.clearVertexSelection();
		// Before the key is set: the selection change clears an edge selection only when nodes become selected.
		this.selection?.clean();
		this.selectedEdgeKey = GraphEdgeKey.of(modelEdge);
		this.selectedEdgeSignal.set(modelEdge);
		this.x6Graph.getEdges().forEach(edge => this.applyEdgeStyle(edge));
	}

	private reselectEdge(x6Graph: X6Graph): void
	{
		const key = this.selectedEdgeKey;
		if (key === null) {
			return;
		}
		const cellId = this.cellIdOfKey(key);
		const edge = cellId === null ? null : x6Graph.getCellById(cellId);
		if (cellId === null || !edge?.isEdge()) {
			this.selectedEdgeKey = null;
			this.selectedEdgeSignal.set(null);
			return;
		}
		this.selectedEdgeSignal.set(this.edgeById.get(cellId) ?? null);
		this.applyEdgeStyle(edge);
	}

	private cellIdOf(edge: Pick<GraphEdge, 'sourceId' | 'targetId' | 'itemClassName'>): string | null
	{
		return this.cellIdOfKey(GraphEdgeKey.of(edge));
	}

	private cellIdOfKey(key: string): string | null
	{
		for (const [cellId, candidate] of this.edgeById) {
			if (GraphEdgeKey.of(candidate) === key) {
				return cellId;
			}
		}
		return null;
	}

	/** The area that is not under a docked panel, plus a margin; zoomToVisibleArea fits into it. */
	private visiblePadding(): {left: number; right: number; top: number; bottom: number}
	{
		const insets = this.panelLayout.canvasInsets();
		const margin = PlannerGraphService.FIT_PADDING;
		return {
			left: insets.left + margin,
			right: insets.right + margin,
			top: insets.top + margin,
			bottom: insets.bottom + margin,
		};
	}

	/** Visible = inside the canvas and not under a docked panel, the same area zoomToVisibleArea fits into. */
	private anyNodeVisible(x6Graph: X6Graph): boolean
	{
		const insets = this.panelLayout.canvasInsets();
		const container = x6Graph.container;
		const left = insets.left;
		const top = insets.top;
		const right = container.clientWidth - insets.right;
		const bottom = container.clientHeight - insets.bottom;
		return x6Graph.getNodes().some(node => {
			const box = x6Graph.localToGraph(node.getBBox());
			return box.x < right && box.x + box.width > left && box.y < bottom && box.y + box.height > top;
		});
	}

	/** x6's zoomToFit centers on the full canvas, so the padding asymmetry is applied as a translation. */
	private zoomToVisibleArea(x6Graph: X6Graph): void
	{
		const padding = this.visiblePadding();
		x6Graph.zoomToFit({padding, maxScale: PlannerGraphService.FIT_MAX_SCALE});
		x6Graph.translateBy((padding.left - padding.right) / 2, (padding.top - padding.bottom) / 2);
	}

	/** Where zoomed-out names reach the smallest readable size; derived from the label rule, so it follows the node scale. */
	private readableZoom(): number
	{
		const fullName = NodeGeometry.ZOOMED_OUT_NAME_MAX_FONT * this.settings.graph().nodeScale;
		return Math.min(PlannerGraphService.FIT_MAX_SCALE, PlannerGraphService.LABEL_MIN_PX / fullName);
	}

	/**
	 * Fits like zoomToVisibleArea, but a graph too big to read whole stays at the readable zoom. Graphs flow towards
	 * their products, so the end holding the main product stays in view, centred on that node across the flow.
	 */
	private autoFit(x6Graph: X6Graph, graph: Graph): void
	{
		const padding = this.visiblePadding();
		const container = x6Graph.container;
		const areaWidth = container.clientWidth - padding.left - padding.right;
		const areaHeight = container.clientHeight - padding.top - padding.bottom;
		const minZoom = this.readableZoom();
		// Local coordinates, like the anchor cell's box: getContentBBox is already scaled by the current zoom, which breaks a re-fit.
		const box = x6Graph.getContentArea();
		if (areaWidth <= 0 || areaHeight <= 0 || box.width <= 0 || box.height <= 0
			|| Math.min(areaWidth / box.width, areaHeight / box.height) >= minZoom) {
			this.zoomToVisibleArea(x6Graph);
			return;
		}
		const anchorCell = this.mainProductCell(x6Graph, graph);
		const anchor = anchorCell ? anchorCell.getBBox().getCenter() : box.getCenter();
		const center = box.getCenter();
		const alongX = Math.abs(anchor.x - center.x) / box.width >= Math.abs(anchor.y - center.y) / box.height;
		const place = (min: number, size: number, area: number, start: number, toward: number | null, focus: number): number => {
			const visible = area / minZoom;
			let local: number;
			if (size <= visible) {
				local = min + size / 2 - visible / 2;
			} else if (toward === null) {
				local = Math.max(min, Math.min(focus - visible / 2, min + size - visible));
			} else {
				local = toward > 0 ? min + size - visible : min;
			}
			return start - local * minZoom;
		};
		const towardX = alongX ? Math.sign(anchor.x - center.x) || 1 : null;
		const towardY = alongX ? null : Math.sign(anchor.y - center.y) || 1;
		x6Graph.zoom(minZoom, {absolute: true});
		x6Graph.translate(
			place(box.x, box.width, areaWidth, padding.left, towardX, anchor.x),
			place(box.y, box.height, areaHeight, padding.top, towardY, anchor.y),
		);
	}

	/** The first requested item's product node, else the first product, else none. */
	private mainProductCell(x6Graph: X6Graph, graph: Graph): Cell | null
	{
		const products = graph.nodes.filter((node): node is ProductNode => node instanceof ProductNode);
		const firstRequest = this.planManager.activePlan()?.requests.find(request => request.itemClassName !== '')?.itemClassName;
		const product = products.find(node => node.item.className === firstRequest) ?? products[0];
		const cell = product ? x6Graph.getCellById(product.id) : null;
		return cell?.isNode() ? cell : null;
	}

	/** Screen readers get a short summary instead of the SVG's loose labels; the same numbers are in Results. */
	private updateCanvasLabel(graph: Graph): void
	{
		const container = this.x6Graph?.container;
		if (!container) {
			return;
		}
		const count = graph.nodes.length;
		container.setAttribute('aria-label', count === 0
			? 'Factory graph, empty'
			: `Factory graph with ${count} ${count === 1 ? 'node' : 'nodes'}. The numbers are listed in Results.`);
	}

	private resetPointerState(): void
	{
		this.hideNodeTooltip();
		this.hideTooltip();
		this.hideCornerPreview();
		this.clearVertexSelection();
		this.vertexDragAnchorId = null;
		this.hoveredEdgeView = null;
		this.touchedEdgeId = null;
	}

	private createGraph(container: HTMLElement): X6Graph
	{
		PlannerShapeRegistry.ensure(this.nodePresenter.nodeScale());
		this.resetPointerState();
		this.touchGestures?.detach();
		this.touchGestures = null;
		this.x6Graph?.dispose();

		const x6Graph = new X6Graph({
			container,
			autoResize: true,
			panning: true,
			mousewheel: true,
			// A function, so the layout lock applies without rebuilding the graph. A node that cannot move pans the canvas instead (x6 does that itself).
			interacting: this.readOnly ? false : () => this.editingBlocked ? false : ({edgeMovable: false, nodeMovable: !this.layoutLock.locked()}),
			connecting: {
				snap: {radius: PlannerGraphService.CONNECT_SNAP_RADIUS},
				allowBlank: true,
				allowLoop: false,
				allowNode: true,
				allowEdge: false,
				highlight: false,
				validateMagnet: ({magnet}) => !this.readOnly && !this.editingBlocked && PortIds.parse(PortIds.ofMagnet(magnet)) !== null,
				validateConnection: ({targetCell, targetMagnet}) =>
					this.connectGesture.isValidTarget(targetCell ?? null, targetMagnet ?? null),
				// Must not reference the local x6Graph: that breaks type inference of its own initializer.
				createEdge: ({sourceCell, sourceMagnet}) => this.connectGesture.begin(sourceCell, sourceMagnet),
			},
			highlighting: {
				magnetAdsorbed: {name: 'className', args: {className: 'pg-port-adsorbed'}},
			},
		});

		const selection = new Selection({
			enabled: true,
			multiple: true,
			multipleSelectionModifiers: ['ctrl', 'meta', 'shift'],
			rubberband: true,
			modifiers: ['shift'],
			showNodeSelectionBox: false,
			rubberEdge: false,
			filter: cell => cell.isNode(),
		});
		x6Graph.use(selection);
		x6Graph.use(new Export());
		this.containerResizeObserver?.disconnect();
		this.containerResizeObserver = new ResizeObserver(() => this.scheduleRefit());
		this.containerResizeObserver.observe(container);
		container.setAttribute('tabindex', '0');
		container.setAttribute('role', 'region');
		container.querySelectorAll('svg').forEach(svg => svg.setAttribute('aria-hidden', 'true'));

		x6Graph.on('selection:changed', ({selected}) => this.onSelectionChanged(x6Graph, selected));
		x6Graph.on('scale', () => {
			this.hideNodeTooltip();
			this.applyZoomDetail(x6Graph);
		});
		x6Graph.on('translate', () => this.hideNodeTooltip());
		x6Graph.on('node:moving', () => this.hideNodeTooltip());
		this.applyZoomDetail(x6Graph);
		x6Graph.on('cell:contextmenu', ({e, x, y, cell}) => this.onNativeContextMenu(e, {x, y}, cell));
		x6Graph.on('blank:contextmenu', ({e, x, y}) => this.onNativeContextMenu(e, {x, y}, null));
		x6Graph.on('blank:dblclick', ({x, y}) => this.onBlankDoubleClick({x, y}));
		x6Graph.on('node:dblclick', ({node}) => this.onNodeDoubleClick(node));

		this.touchGestures = new GraphTouchGestures(container, {
			isCellElement: target => x6Graph.findViewByElem(target) !== null,
			onTouchUsed: () => this.markTouchUsed(x6Graph),
			onPan: (dx, dy) => x6Graph.translateBy(dx, dy),
			onPinch: (factor, clientX, clientY) => {
				const center = x6Graph.clientToGraph(clientX, clientY);
				x6Graph.zoom(x6Graph.zoom() * factor, {absolute: true, center, minScale: 0.05, maxScale: 4});
			},
			onDoubleTap: (clientX, clientY, target) => {
				const view = x6Graph.findViewByElem(target);
				if (view === null) {
					this.onBlankDoubleClick(x6Graph.clientToLocal(clientX, clientY));
				} else if (view.cell.isNode()) {
					this.onNodeDoubleClick(view.cell);
				}
			},
			onLongPress: (clientX, clientY, target) => {
				this.suppressNativeContextMenuUntil = performance.now() + 1000;
				this.openContextMenuAt(clientX, clientY, x6Graph.clientToLocal(clientX, clientY), x6Graph.findViewByElem(target)?.cell ?? null);
			},
		});
		this.touchGestures.attach();

		x6Graph.on('node:mouseenter', ({node}) => {
			this.applyNodeHover(node, true);
			this.scheduleNodeTooltip(node.id);
		});
		x6Graph.on('node:mouseleave', ({node}) => {
			this.applyNodeHover(node, false);
			this.hideNodeTooltip(node.id);
		});

		// x6 emits cell mousemove only while pressed, so the corner preview uses a native listener (onEdgeHoverMove).
		x6Graph.on('edge:mouseenter', ({view, edge}) => this.showEdgeTools(view, edge));
		x6Graph.on('edge:mouseleave', ({view, edge}) => {
			// A tap ends with a synthetic mouseleave; a tapped edge keeps its handles.
			if (this.touchedEdgeId !== edge.id) {
				this.hideEdgeTools(view, edge);
			}
		});

		x6Graph.on('edge:click', ({view, edge}) => {
			if (PortConnectController.isPreview(edge)) {
				return;
			}
			if (this.touchUsed) {
				this.showEdgeTools(view, edge);
				this.touchedEdgeId = edge.id;
			}
			this.selectEdgeCell(edge.id);
		});
		x6Graph.on('node:click', () => this.releaseTouchedEdge());
		x6Graph.on('blank:click', () => {
			this.releaseTouchedEdge();
			this.clearEdgeSelection();
		});
		this.attachContainer(x6Graph);

		x6Graph.on('blank:mousedown', ({e, x, y}) => {
			if (e.shiftKey) {
				this.rubberbandStart = {x, y};
			} else {
				this.clearVertexSelection();
			}
		});
		x6Graph.on('blank:mouseup', ({x, y}) => {
			const start = this.rubberbandStart;
			this.rubberbandStart = null;
			if (start) {
				this.selectVerticesWithin(start, {x, y});
			}
		});
		x6Graph.on('edge:change:vertices', ({edge}) => {
			const modelEdge = this.edgeById.get(edge.id);
			if (modelEdge) {
				modelEdge.vertices = edge.getVertices();
				this.graphChangedSubject.next();
			}
			if (this.selectedVertexMap.has(edge.id)) {
				this.renderVertexHighlights();
			}
		});

		this.x6Graph = x6Graph;
		this.selection = selection;
		this.selectedNodesSignal.set([]);
		this.edgeById.clear();
		this.zOrder.reset();

		return x6Graph;
	}

	private attachContainer(x6Graph: X6Graph): void
	{
		this.detachContainer();
		const container = x6Graph.container;
		container.addEventListener('mousemove', this.edgeHoverListener);
		container.addEventListener('pointermove', this.pointerListener);
		container.addEventListener('pointerdown', this.pointerListener, true);
		this.labelDrag.attach(x6Graph);
		this.edgePresenter.applyCssVariables(container);
		container.addEventListener('mouseover', this.warningOverListener);
		container.addEventListener('mouseout', this.warningOutListener);
		container.addEventListener('mouseleave', this.tooltipDismissListener);
		container.addEventListener('mousewheel', this.wheelGuardListener, true);
		container.addEventListener('DOMMouseScroll', this.wheelGuardListener, true);
		window.addEventListener('blur', this.tooltipDismissListener);
		this.hoverMoveTarget = container;
	}

	private detachContainer(): void
	{
		const container = this.hoverMoveTarget;
		container?.removeEventListener('mousemove', this.edgeHoverListener);
		container?.removeEventListener('pointermove', this.pointerListener);
		container?.removeEventListener('pointerdown', this.pointerListener, true);
		container?.removeEventListener('mouseover', this.warningOverListener);
		container?.removeEventListener('mouseout', this.warningOutListener);
		container?.removeEventListener('mouseleave', this.tooltipDismissListener);
		container?.removeEventListener('mousewheel', this.wheelGuardListener, true);
		container?.removeEventListener('DOMMouseScroll', this.wheelGuardListener, true);
		this.labelDrag.detach();
		window.removeEventListener('blur', this.tooltipDismissListener);
		this.hoverMoveTarget = null;
	}

	private verticesTool(): EdgeToolNativeItem
	{
		return {
			name: 'vertices',
			args: {
				snapRadius: 10,
				addable: true,
				removable: true,
				attrs: {
					r: 5,
					fill: CanvasStyle.HANDLE_FILL,
					stroke: CanvasStyle.SELECTED_STROKE,
					'stroke-width': 1.5,
					// The move cursor is set while dragging, in styles.scss.
					cursor: 'pointer',
				},
				// The stock tool removes on double-click; here a click without dragging removes.
				processHandle: (handle: VertexHandle) => {
					let moved = false;
					handle.on('change', () => {
						moved = false;
					});
					handle.on('changing', () => {
						moved = true;
					});
					handle.on('changed', args => {
						if (!moved) {
							// Deferred so the tool finishes its move-vertex batch first.
							setTimeout(() => handle.trigger('remove', args));
						}
					});
				},
			},
		};
	}

	private onSelectionChanged(x6Graph: X6Graph, selected: Cell[]): void
	{
		const selectedIds = new Set(selected.filter(cell => cell.isNode()).map(cell => cell.id));
		if (selectedIds.size > 0 && this.selectedEdgeKey !== null) {
			this.selectedEdgeKey = null;
			this.selectedEdgeSignal.set(null);
		}

		x6Graph.getNodes().forEach(cell => {
			const modelNode = this.nodeById.get(cell.id);
			if (selectedIds.has(cell.id)) {
				cell.attr('body/stroke', CanvasStyle.SELECTED_STROKE);
				cell.attr('body/strokeWidth', CanvasStyle.SELECTED_STROKE_WIDTH);
				this.zOrder.schedule(cell, this.touchUsed ? CanvasZ.SELECTED_TOUCH : CanvasZ.NODE_HIGHLIGHT);
			} else if (modelNode) {
				cell.attr('body/stroke', this.bodyStroke(modelNode));
				cell.attr('body/strokeWidth', NodeGeometry.NODE_STROKE_WIDTH);
				this.zOrder.schedule(cell, null);
			}
		});

		x6Graph.getEdges().forEach(edge => this.applyEdgeStyle(edge));

		this.vertexDragAnchorId = selected.find(cell => cell.isNode())?.id ?? null;

		const selectedNodes: Node[] = [];
		selectedIds.forEach(id => {
			const modelNode = this.nodeById.get(id);
			if (modelNode) {
				selectedNodes.push(modelNode);
			}
		});
		this.selectedNodesSignal.set(selectedNodes);
	}

	private selectVerticesWithin(a: GraphPoint, b: GraphPoint): void
	{
		if (!this.x6Graph) {
			return;
		}
		const minX = Math.min(a.x, b.x);
		const maxX = Math.max(a.x, b.x);
		const minY = Math.min(a.y, b.y);
		const maxY = Math.max(a.y, b.y);

		this.selectedVertexMap.clear();
		this.x6Graph.getEdges().forEach(edge => {
			const indices = edge.getVertices()
				.map((vertex, index) => vertex.x >= minX && vertex.x <= maxX && vertex.y >= minY && vertex.y <= maxY ? index : -1)
				.filter(index => index >= 0);
			if (indices.length > 0) {
				this.selectedVertexMap.set(edge.id, indices);
			}
		});
		this.renderVertexHighlights();
	}

	private clearVertexSelection(): void
	{
		this.selectedVertexMap.clear();
		this.rubberbandStart = null;
		this.vertexHighlights.forEach(circle => circle.remove());
		this.vertexHighlights = [];
	}

	private renderVertexHighlights(): void
	{
		this.vertexHighlights.forEach(circle => circle.remove());
		this.vertexHighlights = [];
		const x6Graph = this.x6Graph;
		if (!x6Graph) {
			return;
		}
		this.selectedVertexMap.forEach((indices, edgeId) => {
			const edge = x6Graph.getCellById(edgeId);
			if (!edge?.isEdge()) {
				return;
			}
			const vertices = edge.getVertices();
			indices.forEach(index => {
				const vertex = vertices[index];
				if (!vertex) {
					return;
				}
				const circle = this.createHandleCircle();
				circle.setAttribute('cx', String(vertex.x));
				circle.setAttribute('cy', String(vertex.y));
				x6Graph.view.decorator.appendChild(circle);
				this.vertexHighlights.push(circle);
			});
		});
	}

	/** x6 moves all vertices of edges touching a selected node: undo that for unselected corners, and apply it to selected corners on untouched edges. */
	private applySelectionDragToVertices(dx: number, dy: number): void
	{
		if (!this.x6Graph || this.selectedVertexMap.size === 0) {
			return;
		}
		this.x6Graph.getEdges().forEach(edge => {
			const selectedIndices = new Set(this.selectedVertexMap.get(edge.id) ?? []);
			const touched = this.isEdgeTouchingSelection(edge);
			const vertices = edge.getVertices();
			let changed = false;
			vertices.forEach((vertex, index) => {
				if (touched && !selectedIndices.has(index)) {
					vertices[index] = {x: vertex.x - dx, y: vertex.y - dy};
					changed = true;
				} else if (!touched && selectedIndices.has(index)) {
					vertices[index] = {x: vertex.x + dx, y: vertex.y + dy};
					changed = true;
				}
			});
			if (changed) {
				edge.setVertices(vertices);
			}
		});
	}

	private isEdgeTouchingSelection(edge: X6Edge): boolean
	{
		const selection = this.selection;
		return selection !== null
			&& (selection.isSelected(edge.getSourceCellId()) || selection.isSelected(edge.getTargetCellId()));
	}

	private onEdgeHoverMove(e: MouseEvent): void
	{
		if (this.tooltipAnchor && !this.tooltipAnchor.contains(e.target as Element | null)) {
			this.hideTooltip();
		}
		if (this.labelDrag.isDragging()) {
			return;
		}
		if (e.buttons === 0) {
			this.labelDrag.updateHover(e);
		}
		if (!this.hoveredEdgeView || !this.x6Graph) {
			return;
		}
		// x6 may swallow mouseleave during a press, so end the hover here. Compared by id: raising the edge re-renders its view.
		const hoveredId = this.hoveredEdgeView.cell.id;
		const under = this.x6Graph.findViewByElem(e.target as Element | null);
		if (e.buttons === 0 && under?.cell.id !== hoveredId && this.touchedEdgeId !== hoveredId) {
			this.endEdgeHover();
			return;
		}
		// Over a label a press drags the label, so no corner is offered there.
		if (this.layoutFrozen() || this.labelDrag.hoveredEdgeId() !== null) {
			this.hideCornerPreview();
			return;
		}
		const point = this.x6Graph.clientToLocal(e.clientX, e.clientY);
		this.moveCornerPreview(this.hoveredEdgeView, point.x, point.y);
	}

	private endEdgeHover(): void
	{
		const view = this.hoveredEdgeView;
		this.hoveredEdgeView = null;
		this.touchedEdgeId = null;
		this.hideCornerPreview();
		if (view === null) {
			return;
		}
		const edge = view.cell;
		if (edge.isEdge()) {
			edge.removeTools();
			this.applyEdgeHover(view, edge, false);
		}
	}

	private moveCornerPreview(view: EdgeView, x: number, y: number): void
	{
		if (!this.x6Graph) {
			return;
		}

		const point = view.path.closestPoint({x, y});
		const nearHandle = view.cell.getVertices()
			.some(vertex => Math.hypot(vertex.x - point.x, vertex.y - point.y) < PlannerGraphService.CORNER_PREVIEW_SNAP);
		if (nearHandle) {
			this.hideCornerPreview();
			return;
		}

		if (!this.cornerPreview) {
			const circle = this.createHandleCircle();
			circle.setAttribute('opacity', '0.6');
			this.x6Graph.view.decorator.appendChild(circle);
			this.cornerPreview = circle;
		}
		this.cornerPreview.setAttribute('cx', String(point.x));
		this.cornerPreview.setAttribute('cy', String(point.y));
	}

	private hideCornerPreview(): void
	{
		this.cornerPreview?.remove();
		this.cornerPreview = null;
	}

	private createHandleCircle(): SVGCircleElement
	{
		const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
		circle.setAttribute('r', '5');
		circle.setAttribute('fill', CanvasStyle.HANDLE_FILL);
		circle.setAttribute('stroke', CanvasStyle.SELECTED_STROKE);
		circle.setAttribute('stroke-width', '1.5');
		circle.style.pointerEvents = 'none';
		return circle;
	}

	private isEdgeHighlighted(edge: X6Edge): boolean
	{
		if (this.selectedEdgeKey !== null) {
			const modelEdge = this.edgeById.get(edge.id);
			return modelEdge !== undefined && GraphEdgeKey.of(modelEdge) === this.selectedEdgeKey;
		}
		return this.isEdgeTouchingSelection(edge);
	}

	private applyEdgeStyle(edge: X6Edge): void
	{
		if (PortConnectController.isPreview(edge)) {
			return;
		}
		const highlighted = this.isEdgeHighlighted(edge);
		this.edgePresenter.applyHighlight(edge, highlighted);
		this.zOrder.schedule(edge, highlighted ? CanvasZ.EDGE_HIGHLIGHT : null);
	}

	/** Class on the view, not an attr: attr writes re-apply all attrs and re-fetch the label icon. `:hover` fails since the vertex tool covers the edge. */
	private applyEdgeHover(view: EdgeView, edge: X6Edge, hovered: boolean): void
	{
		if (hovered) {
			view.addClass(CanvasClasses.EDGE_HOVER);
		} else {
			view.removeClass(CanvasClasses.EDGE_HOVER);
		}
		this.zOrder.schedule(edge, hovered || this.isEdgeHighlighted(edge) ? CanvasZ.EDGE_HIGHLIGHT : null);
	}

	private markTouchUsed(x6Graph: X6Graph): void
	{
		if (this.touchUsed) {
			return;
		}
		this.touchUsed = true;
		x6Graph.container.classList.add('pg-touch');
		const selected = this.selection?.cells ?? [];
		if (selected.length > 0) {
			this.onSelectionChanged(x6Graph, selected);
		}
	}

	private showEdgeTools(view: EdgeView, edge: X6Edge): void
	{
		if (PortConnectController.isPreview(edge)) {
			return;
		}
		if (this.touchedEdgeId !== null && this.touchedEdgeId !== edge.id) {
			this.releaseTouchedEdge();
		}
		this.hoveredEdgeView = view;
		if (!this.layoutFrozen() && !edge.hasTools()) {
			edge.addTools([this.verticesTool()]);
		}
		this.applyEdgeHover(view, edge, true);
	}

	private hideEdgeTools(view: EdgeView, edge: X6Edge): void
	{
		if (PortConnectController.isPreview(edge)) {
			return;
		}
		if (this.hoveredEdgeView?.cell.id === edge.id) {
			this.hoveredEdgeView = null;
		}
		edge.removeTools();
		this.applyEdgeHover(view, edge, false);
		this.hideCornerPreview();
	}

	/** Looked up again: raising the edge re-renders its view. */
	private releaseTouchedEdge(): void
	{
		const id = this.touchedEdgeId;
		this.touchedEdgeId = null;
		const cell = id === null ? null : this.x6Graph?.getCellById(id);
		const view = cell && cell.isEdge() ? this.x6Graph?.findViewByCell(cell) : null;
		if (cell && cell.isEdge() && view instanceof EdgeView) {
			this.hideEdgeTools(view, cell);
		}
	}

	private applyNodeHover(cell: Cell, hovered: boolean): void
	{
		if (this.selection?.isSelected(cell)) {
			return;
		}
		this.zOrder.schedule(cell, hovered ? CanvasZ.NODE_HIGHLIGHT : null);
	}

	/** A long press already opened the menu, and the browser's own context menu event follows it. */
	private onNativeContextMenu(e: {preventDefault(): void; clientX?: number; clientY?: number}, local: GraphPoint, cell: Cell | null): void
	{
		e.preventDefault();
		if (performance.now() >= this.suppressNativeContextMenuUntil) {
			this.openContextMenuAt(e.clientX ?? 0, e.clientY ?? 0, local, cell);
		}
	}

	private openContextMenuAt(clientX: number, clientY: number, local: GraphPoint, cell: Cell | null): void
	{
		if (cell === null) {
			this.selection?.clean();
			this.clearEdgeSelection();
			this.clearVertexSelection();
			this.contextMenuSubject.next({clientX, clientY, local, nodes: []});
		} else if (cell.isNode()) {
			this.openNodeContextMenu(clientX, clientY, local, cell);
		} else if (cell.isEdge()) {
			const modelEdge = this.edgeById.get(cell.id);
			if (modelEdge) {
				this.selectEdgeCell(cell.id);
				this.contextMenuSubject.next({clientX, clientY, local, nodes: [], edge: modelEdge});
			}
		}
	}

	private openNodeContextMenu(clientX: number, clientY: number, local: GraphPoint, cell: Cell): void
	{
		const selection = this.selection;
		if (!selection) {
			return;
		}

		if (!selection.isSelected(cell)) {
			selection.reset(cell);
		}

		const nodes = selection.cells
			.map(selectedCell => this.nodeById.get(selectedCell.id))
			.filter((node): node is Node => node !== undefined);

		this.contextMenuSubject.next({clientX, clientY, local, nodes});
	}

	private onBlankDoubleClick(local: GraphPoint): void
	{
		if (!this.readOnly && !this.editingBlocked) {
			this.actions.requestNodeAdd(local);
		}
	}

	private onNodeDoubleClick(cell: Cell): void
	{
		const modelNode = this.nodeById.get(cell.id);
		if (!modelNode) {
			return;
		}
		if (modelNode instanceof SubplanNode) {
			this.actions.requestSubplanOpen(modelNode.subplanId);
		} else {
			this.selectNodeById(modelNode.id);
			// focusPanel, not openPanel: an inspector hidden behind another tab must come to the front.
			this.panelLayout.focusPanel('inspector');
		}
	}

	/** Positions are frozen: nodes, connection corners and connection labels. Connecting ports still works. */
	private layoutFrozen(): boolean
	{
		return this.readOnly || this.editingBlocked || this.layoutLock.locked();
	}

	private onLayoutLockChanged(locked: boolean): void
	{
		if (!locked || !this.x6Graph) {
			return;
		}
		this.hideCornerPreview();
		this.labelDrag.setHovered(null);
		this.x6Graph.getEdges().forEach(edge => {
			if (edge.hasTools()) {
				edge.removeTools();
			}
		});
	}

	private trackNodeMoves(x6Graph: X6Graph, nodes: Node[]): void
	{
		this.nodeById.clear();
		nodes.forEach(node => this.nodeById.set(node.id, node));

		// Not node:moved: that misses nodes dragged as part of a multi-selection.
		x6Graph.on('node:change:position', ({node, current, previous}) => {
			const modelNode = this.nodeById.get(node.id);
			if (modelNode) {
				const position = node.getPosition();
				modelNode.x = position.x;
				modelNode.y = position.y;
				this.graphChangedSubject.next();
			}
			// Every node of a selection drag fires this; apply the delta once, via the anchor.
			if (node.id === this.vertexDragAnchorId && current && previous) {
				this.applySelectionDragToVertices(current.x - previous.x, current.y - previous.y);
			}
		});
	}

	private commitLabelDistance(cellId: string, distance: number): void
	{
		const modelEdge = this.edgeById.get(cellId);
		const cell = this.x6Graph?.getCellById(cellId);
		const label = cell?.isEdge() ? cell.getLabelAt(0) : null;
		if (!modelEdge || !cell?.isEdge() || !label) {
			return;
		}
		modelEdge.labelDistance = distance;
		cell.setLabelAt(0, {...label, position: {distance}});
		this.graphChangedSubject.next();
	}

	/** A container class rather than cell attrs: attr writes re-fetch every icon, and this runs on each zoom step. */
	private applyZoomDetail(x6Graph: X6Graph): void
	{
		const graph = this.settings.graph();
		const zoom = x6Graph.zoom();
		const container = x6Graph.container;
		const simplified = graph.simplifyWhenZoomedOut && zoom * graph.nodeScale < PlannerGraphService.ZOOMED_OUT_SCALE;
		// The labels swap to their icon exactly when their text would drop below the readable size.
		const tinyEdgeText = zoom * graph.edgeScale * PlannerEdgePresenter.LABEL_FONT_SIZE < PlannerGraphService.EDGE_TEXT_MIN_PX;
		container.style.setProperty('--pg-zoom', String(zoom));
		container.style.setProperty('--pg-label-min-px', String(PlannerGraphService.LABEL_MIN_PX));
		container.classList.toggle(CanvasClasses.ZOOMED_OUT_NODES, simplified);
		container.classList.toggle(CanvasClasses.ZOOMED_OUT_EDGES, graph.simplifyWhenZoomedOut && tinyEdgeText);
		container.classList.toggle(CanvasClasses.TINY_EDGE_TEXT, tinyEdgeText);
		untracked(() => this.simplifiedSignal.set(simplified));
	}

	/** Delegated: x6 renders views asynchronously, so indicators may not exist yet after restore(). */
	private onWarningHover(event: MouseEvent): void
	{
		const target = event.target as Element | null;
		const port = target?.closest?.('[port]');
		if (port) {
			if (!this.connectGesture.isActive()) {
				this.showPortTooltip(port);
			}
			return;
		}
		const indicator = target?.closest?.(GraphTooltipPresenter.INDICATOR_SELECTOR);
		const node = indicator ? this.cellNodeOf(indicator) : null;
		if (!indicator || !node) {
			return;
		}
		const content = this.tooltips.indicatorTooltip(indicator, node, this.warningsById.get(node.id));
		if (content !== null) {
			this.showTooltip(content, indicator);
		}
	}

	private onWarningOut(event: MouseEvent): void
	{
		if ((event.target as Element | null)?.closest?.(`${GraphTooltipPresenter.INDICATOR_SELECTOR}, [port]`)) {
			this.hideTooltip();
			// Back on the node body: x6 fires no new mouseenter for it.
			const related = event.relatedTarget as Element | null;
			const cellId = related?.closest?.('g[data-cell-id]')?.getAttribute('data-cell-id');
			if (cellId && this.nodeById.has(cellId) && !related?.closest?.(`${GraphTooltipPresenter.INDICATOR_SELECTOR}, [port]`)) {
				this.scheduleNodeTooltip(cellId);
			}
		}
	}

	private scheduleNodeTooltip(cellId: string): void
	{
		this.cancelNodeTooltip();
		if (this.lastPointerType !== 'mouse') {
			return;
		}
		this.nodeTooltipTimer = setTimeout(() => {
			this.nodeTooltipTimer = null;
			untracked(() => this.showNodeTooltip(cellId));
		}, PlannerGraphService.NODE_TOOLTIP_DELAY);
	}

	private showNodeTooltip(cellId: string): void
	{
		const x6Graph = this.x6Graph;
		const node = this.nodeById.get(cellId);
		const cell = x6Graph?.getCellById(cellId);
		const view = cell ? x6Graph?.findViewByCell(cell) : null;
		// A port or warning tooltip already showing wins; so does any press in progress.
		if (!x6Graph || !node || !view || this.lastPointerType !== 'mouse' || this.connectGesture.isActive()
			|| this.labelDrag.isDragging() || (this.tooltipAnchor !== null && this.tooltipAnchor !== view.container)) {
			return;
		}
		this.showTooltip(this.hoverTooltips.content(node, this.nodePresenter.displayName(node)), view.container);
	}

	private cancelNodeTooltip(): void
	{
		if (this.nodeTooltipTimer !== null) {
			clearTimeout(this.nodeTooltipTimer);
			this.nodeTooltipTimer = null;
		}
	}

	/** With a cell id, only that node's own tooltip goes: leaving a node must not close a port tooltip that just opened. */
	private hideNodeTooltip(cellId?: string): void
	{
		this.cancelNodeTooltip();
		const anchor = this.tooltipAnchor;
		if (anchor === null || !anchor.matches('g[data-cell-id]')) {
			return;
		}
		if (cellId === undefined || anchor.getAttribute('data-cell-id') === cellId) {
			this.hideTooltip();
		}
	}

	private showPortTooltip(portElement: Element): void
	{
		const info = PortIds.parse(portElement.getAttribute('port'));
		const node = this.cellNodeOf(portElement);
		if (!info || !node) {
			return;
		}
		const graph: Graph = {nodes: [...this.nodeById.values()], edges: [...this.edgeById.values()]};
		this.showTooltip(this.tooltips.portTooltip(node, info, graph), portElement);
	}

	private cellNodeOf(element: Element): Node | null
	{
		const cellId = element.closest('g[data-cell-id]')?.getAttribute('data-cell-id');
		return cellId ? this.nodeById.get(cellId) ?? null : null;
	}

	private showTooltip(content: NodeTooltipContent, anchor: Element): void
	{
		this.tooltipAnchor = anchor;
		this.nodeTooltip.show(content, anchor.getBoundingClientRect());
	}

	private hideTooltip(): void
	{
		this.tooltipAnchor = null;
		this.nodeTooltip.hide();
	}

}
