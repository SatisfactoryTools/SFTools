import {faDiagramProject, faKeyboard, faPlus, faRotateLeft} from '@fortawesome/free-solid-svg-icons';
import {BulkResetCounts} from '@src/Model/Planner/BulkReset/BulkResetCounts';
import {BulkResetKind} from '@src/Model/Planner/BulkReset/BulkResetKind';
import {PlanBulkResetter} from '@src/Model/Planner/BulkReset/PlanBulkResetter';
import {ContextMenuItem} from '@src/Components/Planner/ContextMenu/ContextMenuItem';
import {PlannerContextMenu} from '@src/Components/Planner/ContextMenu/PlannerContextMenu';
import {PlannerActionsService} from '@src/Components/Planner/PlannerActionsService';
import {GraphPoint} from '@src/Model/Planner/Graph/GraphPoint';

export class BlankContextMenu extends PlannerContextMenu
{

	public constructor(
		private readonly actions: PlannerActionsService,
		private readonly position: GraphPoint,
		private readonly hasPlan: boolean,
		private readonly resets: BulkResetCounts | null = null,
		private readonly showShortcuts: (() => void) | null = null,
	)
	{
		super();
	}

	public getItems(): ContextMenuItem[]
	{
		const items: ContextMenuItem[] = [
			{
				label: 'Add node…',
				icon: faPlus,
				hotkey: 'graph.addNode',
				action: () => this.actions.requestNodeAdd(this.position),
			},
		];
		if (this.hasPlan) {
			items.push({
				label: 'Create subplan',
				icon: faDiagramProject,
				hotkey: 'graph.createSubplan',
				action: () => this.actions.requestSubplanCreate(this.position),
			});
		}
		if (this.resets !== null) {
			(Object.keys(PlanBulkResetter.LABELS) as BulkResetKind[])
				.filter(kind => this.resets![kind] > 0)
				.forEach(kind => items.push({
					label: `${PlanBulkResetter.LABELS[kind]} (${this.resets![kind]})`,
					icon: faRotateLeft,
					action: () => this.actions.requestBulkReset(kind),
				}));
		}
		if (this.showShortcuts !== null) {
			items.push({
				label: 'Keyboard shortcuts',
				icon: faKeyboard,
				hotkey: 'app.shortcuts',
				action: this.showShortcuts,
			});
		}
		return items;
	}

}
