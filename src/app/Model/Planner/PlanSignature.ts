import {Folder} from '@src/Model/Planner/Folder';
import {Plan} from '@src/Model/Planner/Plan';
import {PlanDataSerializer} from '@src/Model/Planner/PlanDataSerializer';

/** Equal signatures mean two copies would be saved the same, whatever object identity or revision they carry. */
export class PlanSignature
{

	public static plan(plan: Plan): string
	{
		return JSON.stringify([
			plan.name,
			plan.folderId,
			plan.parentPlanId,
			plan.linkAccess ?? true,
			// A round trip, so a revived graph and its stored form compare equal.
			JSON.parse(PlanDataSerializer.plan(plan)),
		]);
	}

	public static folder(folder: Folder): string
	{
		return JSON.stringify([folder.name, folder.parentId, JSON.parse(PlanDataSerializer.folder(folder))]);
	}

}
