import {ChangeDetectionStrategy, Component} from '@angular/core';
import {PlannerNodeTooltipService} from '@src/Components/Planner/Tooltip/PlannerNodeTooltipService';

@Component({
	selector: 'planner-node-tooltip',
	templateUrl: './PlannerNodeTooltipComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
})
export class PlannerNodeTooltipComponent
{

	private static readonly TOOLTIP_WIDTH = 280;
	private static readonly TOOLTIP_HEIGHT = 120;

	public constructor(public readonly tooltip: PlannerNodeTooltipService)
	{
	}

	public get left(): number
	{
		return Math.max(0, Math.min(this.tooltip.position().x, window.innerWidth - PlannerNodeTooltipComponent.TOOLTIP_WIDTH));
	}

	public get top(): number
	{
		return Math.max(0, Math.min(this.tooltip.position().y, window.innerHeight - PlannerNodeTooltipComponent.TOOLTIP_HEIGHT));
	}

}
