import {Injectable, Signal, signal} from '@angular/core';
import {SettingsGroup} from '@src/Model/Planner/SettingsGroup';

/** Kept outside the Production request panel, so the folder context menu can open it on the right row before the panel exists. */
@Injectable({providedIn: 'root'})
export class FolderSettingsDisclosure
{

	private readonly openSignal = signal(false);
	public readonly open: Signal<boolean> = this.openSignal.asReadonly();

	private readonly highlightSignal = signal<SettingsGroup | null>(null);
	public readonly highlight: Signal<SettingsGroup | null> = this.highlightSignal.asReadonly();

	public toggle(): void
	{
		this.openSignal.update(open => !open);
		this.highlightSignal.set(null);
	}

	public show(highlight: SettingsGroup | null): void
	{
		this.openSignal.set(true);
		this.highlightSignal.set(highlight);
	}

	public clearHighlight(): void
	{
		this.highlightSignal.set(null);
	}

}
