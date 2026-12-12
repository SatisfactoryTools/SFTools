import {NodeTooltipRow} from '@src/Components/Planner/Tooltip/NodeTooltipRow';

export interface NodeTooltipSection
{

	readonly heading: string;
	readonly rows: NodeTooltipRow[];

}
