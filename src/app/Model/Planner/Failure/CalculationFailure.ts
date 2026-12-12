import {CalculatorTab} from '@src/Components/Planner/Panels/Calculator/CalculatorTab';
import {CalculationProblem} from '@src/Model/Planner/Failure/CalculationProblem';

export interface CalculationFailure
{

	readonly message: string;
	readonly problems: readonly CalculationProblem[];
	readonly tabs: readonly CalculatorTab[];

	/** The reason is still being worked out (one more calculation without limits). */
	readonly diagnosing?: boolean;

}
