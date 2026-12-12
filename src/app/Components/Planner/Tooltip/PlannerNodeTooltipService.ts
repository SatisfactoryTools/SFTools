import {Injectable, Signal, signal} from '@angular/core';
import {NodeTooltipContent} from '@src/Components/Planner/Tooltip/NodeTooltipContent';
import {TooltipAnchor} from '@src/Components/Planner/Tooltip/TooltipAnchor';

/** The graph is x6-rendered SVG, which ngx-bootstrap tooltips cannot attach to, so this mirrors the context menu's fixed overlay. */
@Injectable()
export class PlannerNodeTooltipService
{

	private readonly contentSignal = signal<NodeTooltipContent | null>(null);
	public readonly content: Signal<NodeTooltipContent | null> = this.contentSignal.asReadonly();

	private readonly anchorSignal = signal<TooltipAnchor>({left: 0, top: 0, right: 0, bottom: 0});
	public readonly anchor: Signal<TooltipAnchor> = this.anchorSignal.asReadonly();

	public show(content: NodeTooltipContent, anchor: TooltipAnchor): void
	{
		this.anchorSignal.set({left: anchor.left, top: anchor.top, right: anchor.right, bottom: anchor.bottom});
		this.contentSignal.set(content);
	}

	public hide(): void
	{
		this.contentSignal.set(null);
	}

}
