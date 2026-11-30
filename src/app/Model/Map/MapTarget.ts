import {Folder} from '@src/Model/Planner/Folder';
import {Plan} from '@src/Model/Planner/Plan';
import {PlanNameResolver} from '@src/Model/Planner/PlanNameResolver';
import {PlanSettings} from '@src/Model/Planner/PlanSettings';

export class MapTarget
{

	private constructor(
		public readonly plan: Plan | null,
		public readonly folder: Folder | null,
	)
	{
	}

	public static ofPlan(plan: Plan): MapTarget
	{
		return new MapTarget(plan, null);
	}

	public static ofFolder(folder: Folder): MapTarget
	{
		return new MapTarget(null, folder);
	}

	public displayName(names: PlanNameResolver): string
	{
		return this.plan !== null ? names.displayName(this.plan) : this.folder!.name;
	}

	/** A folder without its own settings has none: its plans use the defaults. */
	public get settings(): PlanSettings | null
	{
		return this.plan?.settings ?? this.folder?.settings ?? null;
	}

}
