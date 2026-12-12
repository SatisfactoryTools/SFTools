import {Injectable, Signal, computed, signal} from '@angular/core';
import {ResultsTab} from '@src/Components/Planner/Panels/Results/ResultsTab';
import {ResultsTabDefinitions} from '@src/Components/Planner/Panels/Results/ResultsTabDefinitions';
import {PlanManager} from '@src/Model/Planner/PlanManager';

/** Kept outside the component: the panel is re-created when the layout switches between desktop and phone. */
@Injectable({providedIn: 'root'})
export class ResultsTabStateService
{

	private readonly chosenTabSignal = signal<ResultsTab>('summary');

	/** The Plans tab stays chosen while a plan is open, so the next folder opens on it again. */
	public readonly activeTab: Signal<ResultsTab> = computed(() => {
		const tab = this.chosenTabSignal();
		return this.planManager.activeFolder() === null && ResultsTabDefinitions.FOLDER_ONLY.includes(tab) ? 'summary' : tab;
	});

	public constructor(private readonly planManager: PlanManager)
	{
	}

	public setActiveTab(tab: ResultsTab): void
	{
		this.chosenTabSignal.set(tab);
	}

}
