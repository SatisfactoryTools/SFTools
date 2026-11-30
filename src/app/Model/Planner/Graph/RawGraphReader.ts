import {Graph} from '@src/Model/Planner/Graph/Graph';
import {RawGraphNode} from '@src/Model/Planner/Graph/RawGraphNode';

/** Stored graphs are revived node instances or raw JSON straight from storage, so they are only read structurally here. */
export class RawGraphReader
{

	public static nodes(graph: Graph | null | undefined): RawGraphNode[]
	{
		return (graph?.nodes ?? []) as unknown as RawGraphNode[];
	}

	public static subplanNodes(graph: Graph | null | undefined, subplanId?: string): RawGraphNode[]
	{
		return RawGraphReader.nodes(graph).filter(node => node.type === 'subplan'
			&& node.subplanId !== undefined
			&& (subplanId === undefined || node.subplanId === subplanId));
	}

	/** An idle node is not built at all; any other counts at least once. */
	public static builds(node: RawGraphNode): number
	{
		return node.idle === true ? 0 : Math.max(1, Math.round(node.buildCount ?? 1));
	}

	/** Raw JSON nodes carry itemClassName, hydrated ones an item entity. */
	public static itemClassName(node: RawGraphNode): string | undefined
	{
		return node.itemClassName ?? node.item?.className;
	}

	public static mineAmounts(graph: Graph | null | undefined, factor: number = 1): Map<string, number>
	{
		const usage = new Map<string, number>();
		RawGraphReader.nodes(graph).forEach(node => {
			const className = RawGraphReader.itemClassName(node);
			if (node.type === 'mine' && className !== undefined && typeof node.amount === 'number') {
				usage.set(className, (usage.get(className) ?? 0) + node.amount * factor);
			}
		});
		return usage;
	}

	public static sloops(graph: Graph | null | undefined, lockedOnly: boolean): number
	{
		return RawGraphReader.nodes(graph)
			.filter(node => node.type === 'recipe' && (!lockedOnly || node.locked === true))
			.reduce((sum, node) => sum + (node.groups ?? []).reduce((groupSum, group) => groupSum + (group.machines ?? 0) * (group.sloops ?? 0), 0), 0);
	}

}
