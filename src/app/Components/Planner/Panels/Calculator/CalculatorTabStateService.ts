import {Injectable, Signal, computed, signal} from '@angular/core';
import {CalculatorTab} from '@src/Components/Planner/Panels/Calculator/CalculatorTab';
import {PlanManager} from '@src/Model/Planner/PlanManager';

/** Kept outside the component: the panel is re-created when the layout switches between desktop and phone. */
@Injectable({providedIn: 'root'})
export class CalculatorTabStateService
{

	/** A folder makes nothing and takes nothing in, so it has no Goals or Input tab. */
	public static readonly PLAN_ONLY: readonly CalculatorTab[] = ['request', 'input'];

	private readonly chosenTabSignal = signal<CalculatorTab>('request');

	/** The chosen tab stays chosen while a folder is open, so the next plan opens on it again. */
	public readonly activeTab: Signal<CalculatorTab> = computed(() => {
		const tab = this.chosenTabSignal();
		return this.planManager.activeFolder() !== null && CalculatorTabStateService.PLAN_ONLY.includes(tab) ? 'resources' : tab;
	});

	public constructor(private readonly planManager: PlanManager)
	{
	}

	public setActiveTab(tab: CalculatorTab): void
	{
		this.chosenTabSignal.set(tab);
	}

}
