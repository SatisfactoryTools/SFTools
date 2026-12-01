import {Injectable, Signal, signal} from '@angular/core';
import {ResultsTab} from '@src/Components/Planner/Panels/Results/ResultsTab';

/** Kept outside the component: the panel is re-created when the layout switches between desktop and phone. */
@Injectable({providedIn: 'root'})
export class ResultsTabStateService
{

	private readonly activeTabSignal = signal<ResultsTab>('summary');
	public readonly activeTab: Signal<ResultsTab> = this.activeTabSignal.asReadonly();

	public setActiveTab(tab: ResultsTab): void
	{
		this.activeTabSignal.set(tab);
	}

}
