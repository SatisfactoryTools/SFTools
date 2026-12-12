import {Injectable, Signal, signal} from '@angular/core';

/** The Rearrange ▾ options, which took over from the "Plan layout" panel: Alt+8 and old panel links open them. */
@Injectable({providedIn: 'root'})
export class RearrangeMenuState
{

	private readonly openSignal = signal(false);
	public readonly isOpen: Signal<boolean> = this.openSignal.asReadonly();

	public set(open: boolean): void
	{
		this.openSignal.set(open);
	}

	public toggle(): void
	{
		this.openSignal.update(open => !open);
	}

}
