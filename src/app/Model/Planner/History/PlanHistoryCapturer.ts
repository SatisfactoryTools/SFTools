import {Injectable} from '@angular/core';
import {Plan} from '@src/Model/Planner/Plan';
import {PlanHistoryState} from '@src/Model/Planner/History/PlanHistoryState';

@Injectable({providedIn: 'root'})
export class PlanHistoryCapturer
{

	public capture(plan: Plan, subplans: Plan[]): PlanHistoryState
	{
		const graphJson = plan.graph ? JSON.stringify(plan.graph) : null;
		const graph = graphJson === null ? null : JSON.parse(graphJson) as PlanHistoryState['graph'];
		const content = {requests: plan.requests, inputs: plan.inputs, settings: plan.settings};
		const copy = JSON.parse(JSON.stringify({...content, metadata: plan.metadata})) as Pick<PlanHistoryState, 'requests' | 'inputs' | 'settings' | 'metadata'>;
		return {
			planId: plan.id,
			...copy,
			graphJson,
			graph,
			subplansJson: JSON.stringify(subplans),
			key: JSON.stringify(content) + '|' + PlanHistoryCapturer.positionFree(graph),
		};
	}

	/** Moving nodes is not a step of its own; corners and label positions of connections are. */
	private static positionFree(graph: PlanHistoryState['graph']): string
	{
		if (graph === null) {
			return 'null';
		}
		return JSON.stringify({
			nodes: (graph.nodes as unknown as Record<string, unknown>[]).map(node => ({...node, x: undefined, y: undefined})),
			edges: graph.edges,
		});
	}

}
