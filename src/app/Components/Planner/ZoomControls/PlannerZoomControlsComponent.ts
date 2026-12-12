import {Component, ChangeDetectionStrategy} from '@angular/core';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {faArrowRotateLeft, faArrowRotateRight, faExpand, faEyeLowVision, faImage, faMagnifyingGlass, faMinus, faPlus, faSnowflake, faUpDownLeftRight} from '@fortawesome/free-solid-svg-icons';
import {AppTooltipDirective} from '@src/Components/Common/AppTooltipDirective';
import {FindNodeState} from '@src/Components/Planner/FindNode/FindNodeState';
import {GraphExportDialogService} from '@src/Components/Planner/Export/GraphExportDialogService';
import {PlanHistoryService} from '@src/Components/Planner/PlanHistoryService';
import {GraphLayoutLockService} from '@src/Components/Planner/GraphLayoutLockService';
import {PlannerActionsService} from '@src/Components/Planner/PlannerActionsService';
import {PlannerGraphService} from '@src/Components/Planner/PlannerGraphService';
import {HotkeyService} from '@src/Model/Hotkeys/HotkeyService';

@Component({
	selector: 'planner-zoom-controls',
	templateUrl: './PlannerZoomControlsComponent.html',
	imports: [FaIconComponent, AppTooltipDirective],
	changeDetection: ChangeDetectionStrategy.Eager,
	styles: [`
		:host {
			display: flex;
			flex-direction: column;
			background: #1b2834;
			border: 1px solid #34475a;
			overflow: hidden;
		}
		.zb {
			width: 30px;
			height: 28px;
			display: flex;
			align-items: center;
			justify-content: center;
			border: none;
			border-bottom: 1px solid #34475a;
			background: transparent;
			color: var(--sf-muted);
			font-size: 15px;
			line-height: 1;
			cursor: pointer;
		}
		.zb:last-child { border-bottom: none; }
		.zb:hover:not(:disabled) { background: rgba(255,255,255,0.08); color: #fff; }
		.zb:disabled { color: #4a5d71; cursor: default; }
		.zb-marker { font-size: 12px; color: #7f93a8; cursor: help; }
		.zb-on, .zb-on:hover:not(:disabled) { color: #f0ad4e; }
		.lock-icon {
			position: relative;
			display: inline-block;
			line-height: 1;
		}
		.lock-badge {
			position: absolute;
			right: -6px;
			bottom: -5px;
			font-size: 9px;
			padding: 1px;
			background: #1b2834;
		}
		.zb:hover:not(:disabled) .lock-badge { background: #2e3a46; }
		@media (pointer: coarse) {
			.zb { width: 44px; height: 44px; font-size: 17px; }
			.zb-marker { display: none; }
		}
		/* A column of 44 px buttons is taller than a phone held sideways. */
		@media (pointer: coarse) and (max-height: 500px) {
			:host { flex-direction: row; }
			.zb { border-bottom: none; border-right: 1px solid #34475a; }
			.zb:last-child { border-right: none; }
		}
	`],
})
export class PlannerZoomControlsComponent
{

	public readonly faPlus = faPlus;
	public readonly faMinus = faMinus;
	public readonly faExpand = faExpand;
	public readonly faArrowRotateLeft = faArrowRotateLeft;
	public readonly faArrowRotateRight = faArrowRotateRight;
	public readonly faImage = faImage;
	public readonly faUpDownLeftRight = faUpDownLeftRight;
	public readonly faSnowflake = faSnowflake;
	public readonly faEyeLowVision = faEyeLowVision;
	public readonly faMagnifyingGlass = faMagnifyingGlass;

	public constructor(
		public readonly plannerGraph: PlannerGraphService,
		private readonly actions: PlannerActionsService,
		public readonly history: PlanHistoryService,
		public readonly hotkeys: HotkeyService,
		private readonly exportDialog: GraphExportDialogService,
		public readonly layoutLock: GraphLayoutLockService,
		public readonly findNode: FindNodeState,
	)
	{
	}

	public simplifiedLabel(): string
	{
		return `Simplified view below ${this.plannerGraph.simplifiedBelowPercent()}% zoom. Zoom in for details, or change it in Settings, Graph.`;
	}

	public undo(): void
	{
		this.actions.requestUndo();
	}

	public redo(): void
	{
		this.actions.requestRedo();
	}

	public zoomIn(): void
	{
		this.plannerGraph.zoomIn();
	}

	public zoomOut(): void
	{
		this.plannerGraph.zoomOut();
	}

	public zoomFit(): void
	{
		this.plannerGraph.zoomFit();
	}

	public exportImage(): void
	{
		this.exportDialog.open();
	}

}
