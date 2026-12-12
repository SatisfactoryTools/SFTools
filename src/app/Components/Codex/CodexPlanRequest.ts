/** What the codex asks the planner to do. A null planId starts a new plan. */
export interface CodexPlanRequest
{
	kind: 'make' | 'recipe';
	className: string;
	planId: string | null;
}
