import {Component, ChangeDetectionStrategy, Input, Signal, computed} from '@angular/core';
import {PowerDrawComponent} from '@src/Components/Common/PowerDrawComponent';
import {CalculationFixService} from '@src/Components/Planner/Failure/CalculationFixService';
import {PlanManager} from '@src/Model/Planner/PlanManager';
import {PowerDraw} from '@src/Model/Planner/PowerDraw';
import {SettingsGroups} from '@src/Model/Planner/SettingsGroups';

/** Shown instead of a negative net while the plan makes no power: needing power is normal, not a problem. */
@Component({
	selector: 'power-needed-note',
	templateUrl: './PowerNeededNoteComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [PowerDrawComponent],
})
export class PowerNeededNoteComponent
{

	@Input({required: true}) public draw: PowerDraw = PowerDraw.ZERO;

	public readonly canAdd: Signal<boolean>;

	public constructor(
		private readonly planManager: PlanManager,
		private readonly fixService: CalculationFixService,
	)
	{
		this.canAdd = computed(() => {
			const plan = this.planManager.activePlan();
			if (plan === null || this.planManager.activePlanReadOnly() || (plan.settings.producePowerForFactory ?? false)) {
				return false;
			}
			return !this.planManager.fixedGroupsOf(plan).includes('power') && !SettingsGroups.parentGroupsOf(plan).includes('power');
		});
	}

	/** Opens the Generators tab as well: which fuels to burn is the next thing to choose. */
	public addPowerPlants(): void
	{
		this.planManager.patchActiveSettings({producePowerForFactory: true});
		this.fixService.openTab('power');
	}

}
