import {ContextMenuItem} from '@src/Components/Planner/ContextMenu/ContextMenuItem';

export abstract class PlannerContextMenu
{

	public getTitle(): string | null
	{
		return null;
	}

	public abstract getItems(): ContextMenuItem[];

	public getHotkeyItems(): ContextMenuItem[]
	{
		return this.getItems().flatMap(item => item.children ? [...item.children] : [item]);
	}

}
