import {Folder} from '@src/Model/Planner/Folder';
import {Plan} from '@src/Model/Planner/Plan';

/** What one delete removed, so Undo can put it back with the same ids. */
export interface PlanDeletion
{

	readonly folders: Folder[];
	readonly plans: Plan[];

	/** Parent plans whose subplan nodes the delete removed: their graph before, and the graph the delete left behind. */
	readonly scrubbedParents: {before: Plan; after: Plan}[];

	readonly activePlanId: string | null;
	readonly activeFolderId: string | null;

}
