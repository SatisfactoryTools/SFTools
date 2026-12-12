import {NodeTooltipSection} from '@src/Components/Planner/Tooltip/NodeTooltipSection';

export interface NodeTooltipContent
{

	readonly title: string;
	readonly lines: string[];
	readonly sections?: NodeTooltipSection[];

}
