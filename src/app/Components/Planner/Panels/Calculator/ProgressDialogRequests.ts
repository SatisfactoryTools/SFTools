import {Injectable, Signal, signal} from '@angular/core';
import {ProgressDialogTab} from '@src/Components/Planner/Panels/Calculator/ProgressDialogTab';

@Injectable({providedIn: 'root'})
export class ProgressDialogRequests
{

	private readonly requestSignal = signal<ProgressDialogTab | null>(null);
	public readonly request: Signal<ProgressDialogTab | null> = this.requestSignal.asReadonly();

	public open(tab: ProgressDialogTab): void
	{
		this.requestSignal.set(tab);
	}

	public close(): void
	{
		this.requestSignal.set(null);
	}

}
