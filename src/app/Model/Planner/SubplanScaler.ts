import {Injectable} from '@angular/core';
import {PlanManager} from '@src/Model/Planner/PlanManager';
import {PlanSerializer} from '@src/Model/Planner/PlanSerializer';
import {ProductionNodeScaler} from '@src/Model/Planner/ProductionNodeScaler';
import {SubplanIOResolver} from '@src/Model/Planner/SubplanIOResolver';
import {SubplanNode} from '@src/Model/Planner/Solver/Response/SubplanNode';

@Injectable({providedIn: 'root'})
export class SubplanScaler
{

	public constructor(
		private readonly planManager: PlanManager,
		private readonly planSerializer: PlanSerializer,
		private readonly nodeScaler: ProductionNodeScaler,
		private readonly subplanIO: SubplanIOResolver,
	)
	{
	}

	public scale(subplanId: string, factor: number): void
	{
		this.scaleInto(subplanId, factor, new Set());
	}

	private scaleInto(planId: string, factor: number, scaled: Set<string>): void
	{
		if (!isFinite(factor) || factor <= 0 || factor === 1 || scaled.has(planId)) {
			return;
		}
		if (this.planManager.isReadOnlyPlan(planId)) {
			return;
		}
		const plan = this.planManager.findPlan(planId);
		if (!plan) {
			return;
		}
		scaled.add(planId);

		let graph = plan.graph;
		if (graph) {
			// Nested subplans first: their nodes here re-read an interface that must already be resized.
			const revived = this.planSerializer.reviveGraph(graph);
			revived.nodes
				.filter((node): node is SubplanNode => node instanceof SubplanNode)
				.forEach(node => this.scaleInto(node.subplanId, factor, scaled));
			// Re-reads the already resized subplan rather than being scaled itself.
			graph = this.nodeScaler.scaledGraph(revived, factor, node => this.subplanIO.refresh(node));
		}

		this.planManager.setPlanContent(planId, {
			graph,
			// Maximise rows carry no rate to scale - they ask for "as much as possible".
			requests: plan.requests.map(request => (request.mode ?? 'rate') === 'rate'
				? {...request, ratePerMinute: request.ratePerMinute * factor}
				: {...request}),
			inputs: plan.inputs.map(input => ({...input, amount: input.amount * factor})),
		});
	}

}
