import {Injectable} from '@angular/core';
import {PlanManager} from '@src/Model/Planner/PlanManager';
import {SettingsGroup} from '@src/Model/Planner/SettingsGroup';
import {SettingsGroups} from '@src/Model/Planner/SettingsGroups';

/** Why a settings group cannot be edited in the open plan, for controls that sit outside their group's own tab. */
@Injectable({providedIn: 'root'})
export class SettingsGroupLocks
{

	public constructor(private readonly planManager: PlanManager)
	{
	}

	/** Null when the open plan (or folder) may change the group itself. */
	public reasonOf(group: SettingsGroup): string | null
	{
		const plan = this.planManager.activePlan();
		if (plan === null || this.planManager.activePlanReadOnly()) {
			return null;
		}
		const folder = this.planManager.fixedFolderOf(plan);
		if (folder !== null && folder.fixedGroups.includes(group)) {
			return `Set by folder "${folder.name}"`;
		}
		if (SettingsGroups.parentGroupsOf(plan).includes(group)) {
			const parent = plan.parentPlanId === null ? null : this.planManager.findPlan(plan.parentPlanId);
			if (parent) {
				return `Same as parent plan "${parent.name}"`;
			}
		}
		return null;
	}

}
