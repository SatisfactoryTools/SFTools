import {EdgeView, Graph as X6Graph} from '@antv/x6';
import {CanvasClasses} from '@src/Components/Planner/Canvas/CanvasClasses';
import {EdgeLabelDragHost} from '@src/Components/Planner/Canvas/EdgeLabelDragHost';
import {LabelDrag} from '@src/Components/Planner/LabelDrag';

/**
 * Dragging connection labels along their line, plus clicks and double-clicks on labels and lines. x6's vertices tool
 * draws a transparent path above labels, so presses are caught in the capture phase and hit-tested here.
 */
export class EdgeLabelDragController
{

	private static readonly DRAG_THRESHOLD = 4;
	// Keeps a dragged label off the very ends, where it would sit on the arrowhead or under the node.
	private static readonly MIN_DISTANCE = 0.02;

	private x6Graph: X6Graph | null = null;
	/** Kept apart from the graph: a disposed graph may no longer know its container. */
	private container: HTMLElement | null = null;
	private drag: LabelDrag | null = null;
	private pendingEdgeClick: {cellId: string; clientX: number; clientY: number} | null = null;
	private swallowNextClick = false;
	private hoveredEdgeIdValue: string | null = null;

	private readonly pressListener = (e: MouseEvent) => this.onPress(e);
	private readonly releaseListener = (e: MouseEvent) => this.onRelease(e);
	private readonly dragMoveListener = (e: MouseEvent) => this.onDragMove(e);
	private readonly clickGuardListener = (e: MouseEvent) => this.onClickCapture(e);
	private readonly doubleClickListener = (e: MouseEvent) => this.onDoubleClick(e);

	public constructor(
		private readonly host: EdgeLabelDragHost,
	)
	{
	}

	public attach(x6Graph: X6Graph): void
	{
		this.detach();
		this.x6Graph = x6Graph;
		const container = x6Graph.container;
		this.container = container;
		// Capture: a label must win over the corner tool's path and other edges lying above it, before x6 sees the press.
		container.addEventListener('mousedown', this.pressListener, true);
		container.addEventListener('click', this.clickGuardListener, true);
		container.addEventListener('dblclick', this.doubleClickListener, true);
	}

	public detach(): void
	{
		const container = this.container;
		container?.removeEventListener('mousedown', this.pressListener, true);
		container?.removeEventListener('click', this.clickGuardListener, true);
		container?.removeEventListener('dblclick', this.doubleClickListener, true);
		container?.classList.remove(CanvasClasses.LABEL_GRAB, CanvasClasses.LABEL_DRAGGING);
		document.removeEventListener('mousemove', this.dragMoveListener, true);
		document.removeEventListener('mouseup', this.releaseListener, true);
		this.x6Graph = null;
		this.container = null;
		this.drag = null;
		this.pendingEdgeClick = null;
		this.hoveredEdgeIdValue = null;
	}

	public isDragging(): boolean
	{
		return this.drag !== null;
	}

	public hoveredEdgeId(): string | null
	{
		return this.hoveredEdgeIdValue;
	}

	/** Only looks deeper while the pointer is over some edge: a label hides under the lines above it, never elsewhere. */
	public updateHover(e: MouseEvent): void
	{
		const target = e.target instanceof Element ? e.target : null;
		const overEdge = target !== null && target.closest(`.x6-edge, .${CanvasClasses.VERTEX_PATH}`) !== null;
		this.setHovered(overEdge ? this.labelEdgeAt(e.clientX, e.clientY) : null);
	}

	/** Re-added on every move: raising a hovered edge to the front can re-render its view. */
	public setHovered(cellId: string | null): void
	{
		const previous = this.hoveredEdgeIdValue;
		this.hoveredEdgeIdValue = cellId;
		if (previous !== null && previous !== cellId) {
			this.edgeViewOf(previous)?.removeClass(CanvasClasses.LABEL_HOVER);
		}
		if (cellId !== null) {
			this.edgeViewOf(cellId)?.addClass(CanvasClasses.LABEL_HOVER);
		}
		this.x6Graph?.container.classList.toggle(CanvasClasses.LABEL_GRAB, cellId !== null && !this.host.layoutFrozen());
	}

	private edgeViewOf(cellId: string): EdgeView | null
	{
		const cell = this.x6Graph?.getCellById(cellId);
		const view = cell ? this.x6Graph?.findViewByCell(cell) : null;
		return view instanceof EdgeView ? view : null;
	}

	/**
	 * The topmost connection label under the pointer. Looks through edge lines and the corner tool's path,
	 * which lie above labels, but not through nodes or corner handles.
	 */
	private labelEdgeAt(clientX: number, clientY: number): string | null
	{
		const container = this.x6Graph?.container;
		if (!container) {
			return null;
		}
		for (const element of document.elementsFromPoint(clientX, clientY)) {
			const cell = container.contains(element) ? element.closest('[data-cell-id]') : null;
			if (cell === null) {
				return null;
			}
			if (element.closest('.x6-edge-label') !== null) {
				const id = cell.getAttribute('data-cell-id');
				return id !== null && this.host.modelEdge(id) !== undefined ? id : null;
			}
			const passThrough = element.classList.contains(CanvasClasses.VERTEX_PATH)
				|| (cell.classList.contains('x6-edge') && !element.classList.contains(CanvasClasses.VERTEX_HANDLE));
			if (!passThrough) {
				return null;
			}
		}
		return null;
	}

	private edgeCellIdOf(target: EventTarget | null): string | null
	{
		if (!(target instanceof Element) || target.classList.contains(CanvasClasses.VERTEX_HANDLE)) {
			return null;
		}
		const id = target.closest('[data-cell-id]')?.getAttribute('data-cell-id') ?? null;
		return id !== null && this.host.modelEdge(id) !== undefined ? id : null;
	}

	private onPress(e: MouseEvent): void
	{
		if (e.button !== 0 || !this.x6Graph) {
			return;
		}
		const labelCellId = this.labelEdgeAt(e.clientX, e.clientY);
		if (labelCellId !== null) {
			// Kept from x6, which would add a corner under the label or pan the canvas. The menu misses the press, so close it here.
			e.stopPropagation();
			e.preventDefault();
			this.host.closeContextMenu();
			this.startDrag(labelCellId, e);
			return;
		}
		const lineCellId = this.edgeCellIdOf(e.target);
		if (lineCellId !== null) {
			this.pendingEdgeClick = {cellId: lineCellId, clientX: e.clientX, clientY: e.clientY};
			document.addEventListener('mouseup', this.releaseListener, true);
		}
	}

	private startDrag(cellId: string, e: MouseEvent): void
	{
		const view = this.edgeViewOf(cellId);
		const modelEdge = this.host.modelEdge(cellId);
		if (!view || !modelEdge || !this.x6Graph) {
			return;
		}
		const length = view.getConnectionLength() ?? 0;
		const distance = modelEdge.labelDistance ?? 0.5;
		this.drag = {
			cellId,
			startClientX: e.clientX,
			startClientY: e.clientY,
			startPointerLength: view.getClosestPointLength(this.x6Graph.clientToLocal(e.clientX, e.clientY)) ?? 0,
			startLabelLength: distance * length,
			moved: false,
			distance,
		};
		document.addEventListener('mousemove', this.dragMoveListener, true);
		document.addEventListener('mouseup', this.releaseListener, true);
	}

	/** Moves the label element directly: changing the label through x6 re-renders it, and with it re-fetches its icon, on every move. */
	private onDragMove(e: MouseEvent): void
	{
		const drag = this.drag;
		if (!drag || !this.x6Graph || this.host.layoutFrozen()) {
			return;
		}
		if (!drag.moved) {
			if (Math.hypot(e.clientX - drag.startClientX, e.clientY - drag.startClientY) < EdgeLabelDragController.DRAG_THRESHOLD) {
				return;
			}
			drag.moved = true;
			this.x6Graph.container.classList.add(CanvasClasses.LABEL_DRAGGING);
			this.host.hideCornerPreview();
		}
		const view = this.edgeViewOf(drag.cellId);
		const length = view?.getConnectionLength() ?? 0;
		if (!view || length <= 0) {
			return;
		}
		const pointerLength = view.getClosestPointLength(this.x6Graph.clientToLocal(e.clientX, e.clientY)) ?? drag.startPointerLength;
		const at = drag.startLabelLength + pointerLength - drag.startPointerLength;
		const min = EdgeLabelDragController.MIN_DISTANCE;
		drag.distance = Math.min(1 - min, Math.max(min, at / length));
		const point = view.getPointAtLength(drag.distance * length);
		const label = view.container.querySelector('.x6-edge-label');
		if (point && label) {
			label.setAttribute('transform', `translate(${point.x},${point.y})`);
		}
	}

	private onRelease(e: MouseEvent): void
	{
		document.removeEventListener('mousemove', this.dragMoveListener, true);
		document.removeEventListener('mouseup', this.releaseListener, true);
		this.x6Graph?.container.classList.remove(CanvasClasses.LABEL_DRAGGING);
		const drag = this.drag;
		const pending = this.pendingEdgeClick;
		this.drag = null;
		this.pendingEdgeClick = null;

		if (drag?.moved) {
			this.host.commitLabelDistance(drag.cellId, drag.distance);
			// The click that follows the drag would select the edge.
			this.swallowNextClick = true;
			setTimeout(() => this.swallowNextClick = false);
		} else if (drag) {
			this.host.selectEdge(drag.cellId);
		} else if (pending && Math.hypot(e.clientX - pending.clientX, e.clientY - pending.clientY) < EdgeLabelDragController.DRAG_THRESHOLD) {
			// The corner tool's path catches clicks on a hovered line, so x6 never reports them as edge clicks.
			this.host.selectEdge(pending.cellId);
		}
	}

	private onClickCapture(e: MouseEvent): void
	{
		if (this.swallowNextClick) {
			this.swallowNextClick = false;
			e.stopPropagation();
		}
	}

	private onDoubleClick(e: MouseEvent): void
	{
		const cellId = this.labelEdgeAt(e.clientX, e.clientY) ?? this.edgeCellIdOf(e.target);
		if (cellId === null) {
			return;
		}
		e.stopPropagation();
		this.host.selectEdge(cellId);
		this.host.openInspector();
	}

}
