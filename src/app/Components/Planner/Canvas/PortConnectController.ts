import {Cell, Edge as X6Edge, Graph as X6Graph, Node as X6Node} from '@antv/x6';
import {CanvasStyle} from '@src/Components/Planner/Canvas/CanvasStyle';
import {CanvasZ} from '@src/Components/Planner/Canvas/CanvasZ';
import {PortConnectHost} from '@src/Components/Planner/Canvas/PortConnectHost';
import {PortIds} from '@src/Components/Planner/Canvas/PortIds';
import {GraphEdgeAddRequest} from '@src/Components/Planner/GraphEdgeAddRequest';
import {PlannerActionsService} from '@src/Components/Planner/PlannerActionsService';
import {PortConnectGesture} from '@src/Components/Planner/PortConnectGesture';

/**
 * Dragging from a node's port to connect it: compatible ports light up, other nodes dim, and the drop becomes a new
 * connection or, on blank canvas, a new node. The drawn edge is only a preview; the real one arrives with the re-render.
 */
export class PortConnectController
{

	private gesture: PortConnectGesture | null = null;
	private markedPorts: Array<{cell: X6Node; portId: string}> = [];
	private dimmedNodeIds: string[] = [];

	public constructor(
		private readonly host: PortConnectHost,
		private readonly actions: PlannerActionsService,
	)
	{
	}

	public static isPreview(edge: X6Edge): boolean
	{
		return (edge.getData() as {tempConnect?: boolean} | null)?.tempConnect === true;
	}

	public isActive(): boolean
	{
		return this.gesture !== null;
	}

	public reset(): void
	{
		this.gesture = null;
		this.markedPorts = [];
		this.dimmedNodeIds = [];
	}

	/** x6's createEdge hook: the preview edge for a drag that starts at sourceMagnet. */
	public begin(sourceCell: Cell, sourceMagnet: Element): X6Edge | null
	{
		const x6Graph = this.host.graph();
		if (!x6Graph) {
			return null;
		}
		const info = PortIds.parse(PortIds.ofMagnet(sourceMagnet));
		if (info) {
			this.host.hideTooltip();
			this.gesture = {nodeId: sourceCell.id, side: info.side, itemClassName: info.itemClassName};
			this.markTargets(x6Graph);
			x6Graph.container.classList.add('pg-connecting');
			this.watchDrop(x6Graph);
		}
		const markers = info?.side === 'in'
			? {sourceMarker: {name: 'block', size: 7}, targetMarker: null}
			: {sourceMarker: null, targetMarker: {name: 'block', size: 7}};
		return x6Graph.createEdge({
			shape: 'edge',
			attrs: {
				line: {
					stroke: CanvasStyle.SELECTED_STROKE,
					strokeWidth: 2,
					strokeDasharray: '5 3',
					...markers,
				},
			},
			data: {tempConnect: true},
			zIndex: CanvasZ.CONNECT_PREVIEW,
		});
	}

	public isValidTarget(targetCell: Cell | null, targetMagnet: Element | null): boolean
	{
		const gesture = this.gesture;
		if (!gesture || !targetCell || !targetCell.isNode() || targetCell.id === gesture.nodeId) {
			return false;
		}
		const node = this.host.nodes().get(targetCell.id);
		if (!node || this.hasEdgeBetween(targetCell.id, gesture)) {
			return false;
		}
		const wantedSide = gesture.side === 'out' ? 'in' : 'out';
		const portInfo = PortIds.parse(PortIds.ofMagnet(targetMagnet));
		if (portInfo) {
			return portInfo.side === wantedSide && portInfo.itemClassName === gesture.itemClassName;
		}
		const ios = wantedSide === 'in' ? node.inputs : node.outputs;
		return ios.some(io => io.item.className === gesture.itemClassName);
	}

	private markTargets(x6Graph: X6Graph): void
	{
		const gesture = this.gesture;
		if (!gesture) {
			return;
		}
		const wantedSide = gesture.side === 'out' ? 'in' : 'out';
		this.host.nodes().forEach((node, id) => {
			if (id === gesture.nodeId) {
				return;
			}
			const cell = x6Graph.getCellById(id);
			if (!cell || !cell.isNode()) {
				return;
			}
			const ios = wantedSide === 'in' ? node.inputs : node.outputs;
			const accepts = ios.some(io => io.item.className === gesture.itemClassName)
				&& !this.hasEdgeBetween(id, gesture);
			const portId = PortIds.of(wantedSide, gesture.itemClassName);
			if (accepts && cell.hasPort(portId)) {
				cell.portProp(portId, 'attrs/portBody/class', 'pg-port pg-port-available');
				cell.portProp(portId, 'attrs/portIcon/class', 'pg-port pg-port-icon pg-port-available');
				this.markedPorts.push({cell, portId});
			} else {
				x6Graph.findViewByCell(cell)?.container.classList.add('pg-node-dim');
				this.dimmedNodeIds.push(id);
			}
		});
	}

	private end(x6Graph: X6Graph): void
	{
		this.gesture = null;
		this.host.hideCornerPreview();
		x6Graph.container.classList.remove('pg-connecting');
		this.markedPorts.forEach(({cell, portId}) => {
			// A recalculation or sync can redraw the node mid-drag and drop the port.
			if (!cell.hasPort(portId)) {
				return;
			}
			cell.portProp(portId, 'attrs/portBody/class', 'pg-port');
			cell.portProp(portId, 'attrs/portIcon/class', 'pg-port pg-port-icon');
		});
		this.markedPorts = [];
		this.dimmedNodeIds.forEach(id => {
			const cell = x6Graph.getCellById(id);
			if (cell) {
				x6Graph.findViewByCell(cell)?.container.classList.remove('pg-node-dim');
			}
		});
		this.dimmedNodeIds = [];
	}

	/** x6 has no single event for connected/dangling/cancelled drops, so settle on the next macrotask. Touch drags end in touchend, not mouseup. */
	private watchDrop(x6Graph: X6Graph): void
	{
		const stop = (): void => {
			document.removeEventListener('mouseup', onMouseUp, true);
			document.removeEventListener('touchend', onTouchEnd, true);
			document.removeEventListener('touchcancel', onTouchEnd, true);
		};
		const onMouseUp = (event: MouseEvent): void => {
			stop();
			const client = {x: event.clientX, y: event.clientY};
			setTimeout(() => this.settleDrop(x6Graph, client));
		};
		const onTouchEnd = (event: TouchEvent): void => {
			stop();
			const touch = event.changedTouches[0];
			const client = {x: touch?.clientX ?? 0, y: touch?.clientY ?? 0};
			setTimeout(() => this.settleDrop(x6Graph, client));
		};
		document.addEventListener('mouseup', onMouseUp, true);
		document.addEventListener('touchend', onTouchEnd, true);
		document.addEventListener('touchcancel', onTouchEnd, true);
	}

	private settleDrop(x6Graph: X6Graph, client: {x: number; y: number}): void
	{
		const gesture = this.gesture;
		this.end(x6Graph);
		if (this.host.graph() !== x6Graph) {
			return;
		}

		const temp = x6Graph.getEdges().find(edge => PortConnectController.isPreview(edge));
		if (!temp || !gesture) {
			if (temp) {
				x6Graph.removeCell(temp);
			}
			return;
		}
		const targetCellId = temp.getTargetCellId();
		const targetPoint = targetCellId ? null : temp.getTargetPoint();
		x6Graph.removeCell(temp);

		if (targetCellId) {
			const request = this.edgeRequestFor(gesture, targetCellId, client);
			if (request) {
				this.actions.requestEdgeAdd(request);
			}
			return;
		}
		if (targetPoint) {
			// Drops over incompatible nodes dangle too.
			if (x6Graph.getNodesFromPoint(targetPoint.x, targetPoint.y).length > 0) {
				return;
			}
			this.actions.requestConnectToBlank({
				nodeId: gesture.nodeId,
				itemClassName: gesture.itemClassName,
				side: gesture.side === 'out' ? 'output' : 'input',
				position: {x: targetPoint.x, y: targetPoint.y},
			});
		}
	}

	private edgeRequestFor(gesture: PortConnectGesture, droppedOnId: string, client: {x: number; y: number}): GraphEdgeAddRequest | null
	{
		if (!this.host.nodes().has(droppedOnId) || droppedOnId === gesture.nodeId || this.hasEdgeBetween(droppedOnId, gesture)) {
			return null;
		}
		return {
			sourceId: gesture.side === 'out' ? gesture.nodeId : droppedOnId,
			targetId: gesture.side === 'out' ? droppedOnId : gesture.nodeId,
			itemClassName: gesture.itemClassName,
			clientX: client.x,
			clientY: client.y,
		};
	}

	private hasEdgeBetween(otherNodeId: string, gesture: PortConnectGesture): boolean
	{
		return gesture.side === 'out'
			? this.host.hasEdge(gesture.nodeId, otherNodeId, gesture.itemClassName)
			: this.host.hasEdge(otherNodeId, gesture.nodeId, gesture.itemClassName);
	}

}
