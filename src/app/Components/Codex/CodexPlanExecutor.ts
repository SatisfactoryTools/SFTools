import {CodexPlanRequest} from '@src/Components/Codex/CodexPlanRequest';

/** The planner on screen, carrying out the codex's requests on its open plan. */
export interface CodexPlanExecutor
{
	run(request: CodexPlanRequest): void;
}
