import {SolverWorkerOptions} from '@src/Model/Planner/Solver/Worker/SolverWorkerOptions';

export interface SolveOptions
{

	workerOptions?: SolverWorkerOptions;
	timeoutMs?: number;

}
