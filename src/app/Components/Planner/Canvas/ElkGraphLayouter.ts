import {Injectable} from '@angular/core';
import ELK from 'elkjs/lib/elk.bundled.js';
import type {ElkExtendedEdge, ElkNode} from 'elkjs';
import {PlannerEdgePresenter} from '@src/Components/Planner/Canvas/PlannerEdgePresenter';
import {PlannerNodePresenter} from '@src/Components/Planner/Canvas/PlannerNodePresenter';
import {GraphEdge} from '@src/Model/Planner/Graph/GraphEdge';
import {GraphMetrics} from '@src/Model/Planner/Graph/GraphMetrics';
import {GraphPoint} from '@src/Model/Planner/Graph/GraphPoint';
import {GraphLayoutResolver} from '@src/Model/Planner/GraphLayoutResolver';
import {GraphLayoutSettings} from '@src/Model/Planner/GraphLayoutSettings';
import {Node} from '@src/Model/Planner/Solver/Response/Node';

@Injectable({providedIn: 'root'})
export class ElkGraphLayouter
{

	public constructor(
		private readonly graphLayout: GraphLayoutResolver,
		private readonly nodePresenter: PlannerNodePresenter,
		private readonly edgePresenter: PlannerEdgePresenter,
	)
	{
	}

	public async layout(nodes: Node[], edges: GraphEdge[], layoutSettings?: GraphLayoutSettings): Promise<void>
	{
		if (nodes.length === 0) {
			return;
		}
		const settings = this.graphLayout.resolve(layoutSettings);

		const nodeIds = new Set(nodes.map(node => node.id));
		const layoutEdges = edges.filter(e => nodeIds.has(e.sourceId) && nodeIds.has(e.targetId));

		const elkEdges: ElkExtendedEdge[] = layoutEdges.map((e, i) => {
			const label = this.edgePresenter.label(e);
			const size = this.edgePresenter.labelSize(label);
			return {
				id: `e${i}`,
				sources: [e.sourceId],
				targets: [e.targetId],
				labels: [{
					id: `e${i}-label`,
					text: `${label.name}\n${label.rate}`,
					width: size.width,
					height: size.height,
					layoutOptions: {'elk.edgeLabels.inline': 'true'},
				}],
			};
		});

		const elkGraph: ElkNode = {
			id: 'root',
			layoutOptions: {
				'elk.algorithm': 'layered',
				'elk.direction': ({left: 'RIGHT', down: 'DOWN', right: 'LEFT', up: 'UP'} as const)[settings.direction] ?? 'RIGHT',
				'elk.edgeRouting': 'POLYLINE',
				'elk.spacing.edgeLabel': '10',
				'elk.spacing.nodeNode': String(settings.nodeSpacing),
				'elk.layered.spacing.nodeNodeBetweenLayers': String(settings.layerSpacing),
				'elk.layered.spacing.edgeNodeBetweenLayers': '4',
				// The polyline router widens each gap in proportion to this, times how far lines travel sideways; top-to-bottom graphs are wide.
				'elk.layered.spacing.edgeEdgeBetweenLayers': settings.direction === 'down' || settings.direction === 'up' ? '2' : '4',
			},
			children: nodes.map(node => ({
				id: node.id,
				...this.nodePresenter.sizeFor(node),
			})),
			edges: elkEdges,
		};

		const elk = new ELK();
		const laid = await elk.layout(elkGraph);

		const posMap = new Map<string, {x: number; y: number}>();
		(laid.children ?? []).forEach(laidNode => {
			posMap.set(laidNode.id!, {x: laidNode.x ?? 0, y: laidNode.y ?? 0});
		});

		nodes.forEach((node, i) => {
			const pos = posMap.get(node.id) ?? {x: i * (GraphMetrics.NODE_WIDTH + 60), y: 0};
			node.x = pos.x;
			node.y = pos.y;
		});

		const laidEdgeById = new Map((laid.edges ?? []).map(laidEdge => [laidEdge.id, laidEdge]));
		layoutEdges.forEach((edge, i) => {
			const laidEdge = laidEdgeById.get(`e${i}`);
			if (laidEdge) {
				edge.vertices = settings.edgeShape === 'straight' ? [] : this.vertices(laidEdge);
				edge.labelDistance = this.labelDistance(laidEdge);
			}
		});
	}

	private vertices(edge: ElkExtendedEdge): GraphPoint[]
	{
		const points: GraphPoint[] = [];
		(edge.sections ?? []).forEach((section, i) => {
			if (i > 0) points.push(section.startPoint);
			(section.bendPoints ?? []).forEach(pt => points.push(pt));
		});
		return points;
	}

	/** 0–1 ratio along the route, as x6 positions labels. */
	private labelDistance(edge: ElkExtendedEdge): number
	{
		const label = edge.labels?.[0];
		const points: GraphPoint[] = [];
		(edge.sections ?? []).forEach(section => {
			points.push(section.startPoint);
			(section.bendPoints ?? []).forEach(pt => points.push(pt));
			points.push(section.endPoint);
		});
		if (!label || points.length < 2) {
			return 0.5;
		}

		const center = {
			x: (label.x ?? 0) + (label.width ?? 0) / 2,
			y: (label.y ?? 0) + (label.height ?? 0) / 2,
		};

		let total = 0;
		let bestDistance = Infinity;
		let bestAt = 0;
		for (let i = 0; i < points.length - 1; i++) {
			const a = points[i];
			const b = points[i + 1];
			const dx = b.x - a.x;
			const dy = b.y - a.y;
			const length = Math.hypot(dx, dy);
			const t = length === 0 ? 0 : Math.max(0, Math.min(1, ((center.x - a.x) * dx + (center.y - a.y) * dy) / (length * length)));
			const distance = Math.hypot(center.x - (a.x + t * dx), center.y - (a.y + t * dy));
			if (distance < bestDistance) {
				bestDistance = distance;
				bestAt = total + t * length;
			}
			total += length;
		}
		return total === 0 ? 0.5 : bestAt / total;
	}

}
