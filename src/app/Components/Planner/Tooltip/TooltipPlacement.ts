import {NodeTooltipContent} from '@src/Components/Planner/Tooltip/NodeTooltipContent';
import {TooltipAnchor} from '@src/Components/Planner/Tooltip/TooltipAnchor';

export interface TooltipPlacement
{

	readonly content: NodeTooltipContent;
	readonly anchor: TooltipAnchor;
	readonly left: number;
	readonly top: number;

}
