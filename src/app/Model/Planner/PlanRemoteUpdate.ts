import {PlanStore} from '@src/Model/Planner/PlanStore';

/** Changes made in another tab or on another device to the plan that is open here; they wait for the user's choice. */
export interface PlanRemoteUpdate
{

	readonly planIds: readonly string[];

	/** The store as the other side saved it. */
	readonly remote: PlanStore;

	/** The open plan itself is gone there. */
	readonly deleted: boolean;

}
