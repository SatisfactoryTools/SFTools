import {KeyedGroups} from '@src/Model/KeyedGroups';
import {GraphEdge} from '@src/Model/Planner/Graph/GraphEdge';
import {GraphEdgeKey} from '@src/Model/Planner/Graph/GraphEdgeKey';

export class GraphEdgeGroups
{

	public static byItem(edges: GraphEdge[]): Map<string, GraphEdge[]>
	{
		return KeyedGroups.group(edges, edge => edge.itemClassName);
	}

	/** Never mutates the input edges; a merged edge drops its hand-placed route and label position. */
	public static mergeParallel(edges: GraphEdge[]): GraphEdge[]
	{
		const merged = new Map<string, GraphEdge>();
		edges.forEach(edge => {
			const key = GraphEdgeKey.of(edge);
			const existing = merged.get(key);
			if (existing) {
				merged.set(key, {...existing, amount: existing.amount + edge.amount, done: existing.done && edge.done, vertices: undefined, labelDistance: undefined});
			} else {
				merged.set(key, edge);
			}
		});
		return [...merged.values()];
	}

}
