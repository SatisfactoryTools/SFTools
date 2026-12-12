import {ChangeDetectionStrategy, Component, ElementRef, Signal, afterRenderEffect, effect, signal, untracked, viewChild} from '@angular/core';
import {ModalStackService} from '@src/Components/Common/ModalStackService';
import {PlannerContextMenuService} from '@src/Components/Planner/ContextMenu/PlannerContextMenuService';
import {PlannerNodeTooltipService} from '@src/Components/Planner/Tooltip/PlannerNodeTooltipService';
import {TooltipAnchor} from '@src/Components/Planner/Tooltip/TooltipAnchor';
import {TooltipPlacement} from '@src/Components/Planner/Tooltip/TooltipPlacement';

/** Rendered hidden first and measured, so the box can flip to whichever side of its anchor has room. */
@Component({
	selector: 'planner-node-tooltip',
	templateUrl: './PlannerNodeTooltipComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	styles: `
		.node-tooltip {
			position: fixed;
			/* Above panels and floating windows, below the context menu (1050) and dialogs (1060+). */
			z-index: 1040;
			pointer-events: none;
			max-width: min(320px, calc(100vw - 16px));
			background: #1e2d3b;
			border: 1px solid #2e4152;
			padding: 6px 10px;
			font-size: 0.875rem;
			color: #dde4ef;
		}
		.node-tooltip-title {
			color: #e58a72;
		}
		.node-tooltip-heading {
			margin-top: 4px;
			font-size: 0.75rem;
			color: var(--sf-muted);
		}
		.node-tooltip-row {
			display: flex;
			justify-content: space-between;
			gap: 12px;
		}
		.node-tooltip-value {
			flex-shrink: 0;
			font-variant-numeric: tabular-nums;
		}
	`,
})
export class PlannerNodeTooltipComponent
{

	private static readonly GAP = 8;
	private static readonly MARGIN = 8;

	private readonly box = viewChild<ElementRef<HTMLElement>>('box');

	private readonly placementSignal = signal<TooltipPlacement | null>(null);
	public readonly placement: Signal<TooltipPlacement | null> = this.placementSignal.asReadonly();

	public constructor(
		public readonly tooltip: PlannerNodeTooltipService,
		modals: ModalStackService,
		contextMenu: PlannerContextMenuService,
	)
	{
		effect(() => {
			if (modals.anyOpen() || contextMenu.menu() !== null) {
				untracked(() => this.tooltip.hide());
			}
		});
		afterRenderEffect(() => {
			const content = this.tooltip.content();
			const anchor = this.tooltip.anchor();
			const element = this.box()?.nativeElement;
			if (content === null || !element) {
				return;
			}
			const position = this.place(anchor, element.offsetWidth, element.offsetHeight);
			this.placementSignal.set({content, anchor, ...position});
		});
	}

	public visible(): boolean
	{
		const placement = this.placement();
		return placement !== null && placement.content === this.tooltip.content() && placement.anchor === this.tooltip.anchor();
	}

	private place(anchor: TooltipAnchor, width: number, height: number): {left: number; top: number}
	{
		const gap = PlannerNodeTooltipComponent.GAP;
		const margin = PlannerNodeTooltipComponent.MARGIN;
		const right = window.innerWidth - margin;
		const bottom = window.innerHeight - margin;
		const clampLeft = (left: number) => Math.max(margin, Math.min(left, right - width));
		const clampTop = (top: number) => Math.max(margin, Math.min(top, bottom - height));
		if (anchor.right + gap + width <= right) {
			return {left: anchor.right + gap, top: clampTop(anchor.top - 4)};
		}
		if (anchor.left - gap - width >= margin) {
			return {left: anchor.left - gap - width, top: clampTop(anchor.top - 4)};
		}
		const left = clampLeft(anchor.left);
		if (anchor.bottom + gap + height <= bottom) {
			return {left, top: anchor.bottom + gap};
		}
		return {left, top: Math.max(margin, anchor.top - gap - height)};
	}

}
