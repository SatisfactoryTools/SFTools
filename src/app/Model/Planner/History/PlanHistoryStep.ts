import {PlanHistoryState} from '@src/Model/Planner/History/PlanHistoryState';

/** A step still open: the plan has not settled since its first change. */
export interface PlanHistoryStep
{

	readonly before: PlanHistoryState;
	calculated: boolean;
	readonly notes: string[];

}
