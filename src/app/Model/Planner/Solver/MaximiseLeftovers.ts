import {InputSource} from '@src/Model/Planner/Solver/Request/InputSource';

export interface MaximiseLeftovers
{

	limits: Record<string, number>;
	inputs: InputSource[];
	sloops: number;
	carries: Map<string, number>;

}
