import {faCheck, faCompress, faCrosshairs, faExpand, faRotateLeft, faTrashCan} from '@fortawesome/free-solid-svg-icons';
import {ContextMenuItem} from '@src/Components/Planner/ContextMenu/ContextMenuItem';
import {EdgeAmountAction} from '@src/Components/Planner/ContextMenu/EdgeAmountAction';
import {PlannerContextMenu} from '@src/Components/Planner/ContextMenu/PlannerContextMenu';
import {PanelLayoutService} from '@src/Components/Planner/Panel/PanelLayoutService';
import {PlannerActionsService} from '@src/Components/Planner/PlannerActionsService';
import {PlannerGraphService} from '@src/Components/Planner/PlannerGraphService';
import {GraphEdge} from '@src/Model/Planner/Graph/GraphEdge';

export class EdgeContextMenu extends PlannerContextMenu
{

	public constructor(
		private readonly edge: GraphEdge,
		private readonly title: string,
		private readonly minimise: EdgeAmountAction | null,
		private readonly maximise: EdgeAmountAction | null,
		private readonly actions: PlannerActionsService,
		private readonly panelLayout: PanelLayoutService,
		private readonly plannerGraph: PlannerGraphService,
		/** Opened from the inspector: inspecting and the done toggle are buttons there already. */
		private readonly inInspector = false,
	)
	{
		super();
	}

	public override getTitle(): string
	{
		return this.title;
	}

	public getItems(): ContextMenuItem[]
	{
		const inspectorButtons: ContextMenuItem[] = this.inInspector ? [] : [
			{
				label: 'Inspect connection…',
				icon: faCrosshairs,
				hotkey: 'graph.inspectNode',
				action: () => {
					this.plannerGraph.selectEdge(this.edge);
					// focusPanel, not openPanel: an inspector hidden behind another tab must come to the front.
					this.panelLayout.focusPanel('inspector');
				},
			},
			{
				label: this.edge.done ? 'Mark as not done' : 'Mark as done',
				icon: this.edge.done ? faRotateLeft : faCheck,
				hotkey: 'graph.toggleDone',
				action: () => this.actions.requestEdgeDone({edges: [this.edge], done: !this.edge.done}),
			},
		];
		return [
			...inspectorButtons,
			...this.amountItems(),
			{
				label: 'Delete connection',
				icon: faTrashCan,
				hotkey: 'graph.deleteNode',
				action: () => this.actions.requestEdgeDelete(this.edge),
			},
		];
	}

	/** Only the ones that would change the amount are listed. */
	private amountItems(): ContextMenuItem[]
	{
		const items: ContextMenuItem[] = [];
		if (this.minimise !== null) {
			items.push(this.amountItem(faCompress, this.minimise));
		}
		if (this.maximise !== null) {
			items.push(this.amountItem(faExpand, this.maximise));
		}
		return items;
	}

	private amountItem(icon: ContextMenuItem['icon'], action: EdgeAmountAction): ContextMenuItem
	{
		return {
			label: action.label,
			icon,
			action: () => this.actions.requestEdgeAmount({edge: this.edge, amount: action.amount}),
		};
	}

}
