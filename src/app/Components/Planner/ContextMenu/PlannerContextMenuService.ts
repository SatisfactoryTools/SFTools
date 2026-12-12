import {Injectable, Signal, signal} from '@angular/core';
import {ContextMenuPosition} from '@src/Components/Planner/ContextMenu/ContextMenuPosition';
import {PlannerContextMenu} from '@src/Components/Planner/ContextMenu/PlannerContextMenu';

@Injectable()
export class PlannerContextMenuService
{

	private readonly menuSignal = signal<PlannerContextMenu | null>(null);
	public readonly menu: Signal<PlannerContextMenu | null> = this.menuSignal.asReadonly();

	private readonly positionSignal = signal<ContextMenuPosition>({x: 0, y: 0});
	public readonly position: Signal<ContextMenuPosition> = this.positionSignal.asReadonly();

	/** Set when the menu was opened from the keyboard: it then takes the focus, and Escape hands it back here. */
	private returnFocusTo: HTMLElement | null = null;

	public open(menu: PlannerContextMenu, x: number, y: number, returnFocusTo: HTMLElement | null = null): void
	{
		this.returnFocusTo = returnFocusTo;
		this.positionSignal.set({x, y});
		this.menuSignal.set(menu);
	}

	public get keyboardOpened(): boolean
	{
		return this.returnFocusTo !== null;
	}

	public restoreFocus(): void
	{
		const target = this.returnFocusTo;
		this.returnFocusTo = null;
		if (target?.isConnected) {
			target.focus();
		}
	}

	public close(): void
	{
		this.menuSignal.set(null);
		this.returnFocusTo = null;
	}

}
