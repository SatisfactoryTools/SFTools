import type {HighsSolution} from '@src/Model/Planner/Solver/HighsSolution';

export interface HighsEngine
{

	solve(problem: string, options?: object): HighsSolution;

}
