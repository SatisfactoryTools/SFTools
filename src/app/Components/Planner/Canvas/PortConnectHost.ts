import {Graph as X6Graph} from '@antv/x6';
import {Node} from '@src/Model/Planner/Solver/Response/Node';

export interface PortConnectHost
{

	/** The graph currently shown; a drop that settles after it was replaced is dropped. */
	graph(): X6Graph | null;

	nodes(): ReadonlyMap<string, Node>;

	hasEdge(sourceId: string, targetId: string, itemClassName: string): boolean;

	hideTooltip(): void;

	hideCornerPreview(): void;

}
