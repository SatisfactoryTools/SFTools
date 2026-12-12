import {Plan} from '@src/Model/Planner/Plan';

/** The plan the codex's buttons change: the open one in the planner, else the last one opened in this version. */
export interface CodexPlanTarget
{
	plan: Plan;
	/** True inside the planner: the change happens in place. False on the codex page: it opens the planner first. */
	open: boolean;
}
