import {Injectable, Signal, signal} from '@angular/core';
import {PlannerPanelOpener} from '@src/Model/Planner/PlannerPanelOpener';

/** The planner while it is on screen: things outside it (the navbar search) open codex and help in its panels then. */
@Injectable({providedIn: 'root'})
export class PlannerPanelHost
{

	private readonly openerSignal = signal<PlannerPanelOpener | null>(null);
	public readonly opener: Signal<PlannerPanelOpener | null> = this.openerSignal.asReadonly();

	public register(opener: PlannerPanelOpener): void
	{
		this.openerSignal.set(opener);
	}

	public unregister(opener: PlannerPanelOpener): void
	{
		if (this.openerSignal() === opener) {
			this.openerSignal.set(null);
		}
	}

}
