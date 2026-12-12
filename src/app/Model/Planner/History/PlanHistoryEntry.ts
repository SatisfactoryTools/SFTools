import {PlanHistoryState} from '@src/Model/Planner/History/PlanHistoryState';

export interface PlanHistoryEntry
{

	readonly before: PlanHistoryState;
	readonly after: PlanHistoryState;
	readonly label: string;

	/** Undone while it was still calculating: redo has to calculate again. */
	readonly recalculate: boolean;

}
