import {Injectable} from '@angular/core';
import {GroupingMode} from '@src/Model/Planner/GroupingMode';
import {PlanSettings} from '@src/Model/Planner/PlanSettings';
import {SettingsDefaults} from '@src/Model/Settings/SettingsDefaults';

/** Values a plan does not store fall back to the built-in ones, never to the viewer's own plan defaults. */
@Injectable({providedIn: 'root'})
export class GroupingModeResolver
{

	public resolve(settings: PlanSettings | null | undefined): GroupingMode
	{
		return settings?.defaultGroupingMode ?? SettingsDefaults.SETTINGS.planDefaults.groupingMode;
	}

}
