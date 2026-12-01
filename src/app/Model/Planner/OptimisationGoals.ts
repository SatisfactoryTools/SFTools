import {computed, Injectable, Signal} from '@angular/core';
import {OptimisationSettings} from '@src/Model/Planner/OptimisationSettings';
import {PlanManager} from '@src/Model/Planner/PlanManager';

/** The optimisation goal switches, shared by the Optimisation tab and the tabs that hold each goal's numbers. */
@Injectable({providedIn: 'root'})
export class OptimisationGoals
{

	public readonly settings: Signal<OptimisationSettings | undefined>;
	public readonly rawResources: Signal<boolean>;
	public readonly inputs: Signal<boolean>;
	public readonly power: Signal<boolean>;
	public readonly machines: Signal<boolean>;

	public constructor(private readonly planManager: PlanManager)
	{
		this.settings = computed(() => this.planManager.activeSettings()?.optimisation);
		this.rawResources = computed(() => this.settings()?.rawResources ?? true);
		this.inputs = computed(() => this.settings()?.inputs ?? true);
		this.power = computed(() => this.settings()?.power ?? true);
		this.machines = computed(() => this.settings()?.machines ?? false);
	}

	public update(partial: Partial<OptimisationSettings>): void
	{
		this.planManager.patchActiveSettings({
			optimisation: {
				// Persist the effective flags explicitly so a partial edit never flips the absent-means-default fields by accident.
				rawResources: this.rawResources(),
				power: this.power(),
				machines: this.machines(),
				inputs: this.inputs(),
				...this.settings(),
				...partial,
			},
		});
	}

}
