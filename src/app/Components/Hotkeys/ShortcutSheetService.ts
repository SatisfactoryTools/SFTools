import {Injectable, signal} from '@angular/core';

@Injectable({providedIn: 'root'})
export class ShortcutSheetService
{

	private readonly visibleSignal = signal(false);
	public readonly visible = this.visibleSignal.asReadonly();

	public open(): void
	{
		this.visibleSignal.set(true);
	}

	public close(): void
	{
		this.visibleSignal.set(false);
	}

	public toggle(): void
	{
		this.visibleSignal.update(visible => !visible);
	}

}
