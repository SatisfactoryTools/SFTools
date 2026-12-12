import {Plan} from '@src/Model/Planner/Plan';

export interface PlanConflict
{

	readonly local: Plan;

	readonly remote: Plan;

}
