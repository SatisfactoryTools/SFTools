import {faArrowRightToBracket, faClone, faFileExport, faFolderPlus, faObjectGroup, faPen, faPlus, faShareNodes, faXmark} from '@fortawesome/free-solid-svg-icons';
import {ContextMenuItem} from '@src/Components/Planner/ContextMenu/ContextMenuItem';
import {PlannerContextMenu} from '@src/Components/Planner/ContextMenu/PlannerContextMenu';
import {PlanTreeMenuHost} from '@src/Components/Planner/Panels/Plans/PlanTreeMenuHost';

export class FolderContextMenu extends PlannerContextMenu
{

	public constructor(
		private readonly folderId: string,
		private readonly folderName: string,
		private readonly host: PlanTreeMenuHost,
	)
	{
		super();
	}

	public override getTitle(): string
	{
		return this.folderName;
	}

	public getItems(): ContextMenuItem[]
	{
		const items: ContextMenuItem[] = [
			{
				label: 'Rename…',
				icon: faPen,
				hotkey: 'plans.rename',
				action: () => this.host.startRenameFolder(this.folderId, this.folderName),
			},
			{
				label: 'New subfolder…',
				icon: faFolderPlus,
				hotkey: 'plans.newFolder',
				action: () => this.host.startCreateFolder(this.folderId),
			},
			{
				label: 'New plan…',
				icon: faPlus,
				hotkey: 'plans.newPlan',
				action: () => this.host.startCreatePlan(this.folderId),
			},
			{
				label: 'Move to…',
				icon: faArrowRightToBracket,
				action: () => this.host.openMoveTo([{type: 'folder', id: this.folderId}], `Move "${this.folderName}" to…`),
			},
			{
				label: 'Clone folder',
				icon: faClone,
				hotkey: 'plans.clone',
				action: () => this.host.cloneFolder(this.folderId),
			},
			{
				label: 'Share resource limits between plans…',
				icon: faObjectGroup,
				action: () => this.host.shareFolderLimits(this.folderId),
			},
		];

		// Always offered: shareFolder() explains the account requirement rather than the entry quietly disappearing.
		items.push({
			label: 'Share…',
			icon: faShareNodes,
			hotkey: 'plans.share',
			action: () => this.host.shareFolder(this.folderId, this.folderName),
		});

		items.push({
			label: 'Export to a file…',
			icon: faFileExport,
			hotkey: 'plans.exportFile',
			action: () => this.host.exportFolder(this.folderId),
		});

		items.push({
			label: 'Delete folder',
			icon: faXmark,
			hotkey: 'plans.delete',
			action: () => this.host.deleteFolder(this.folderId, this.folderName),
		});

		return items;
	}

}
