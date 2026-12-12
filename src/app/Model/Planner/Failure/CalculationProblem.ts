import {CalculationFuelChoice} from '@src/Model/Planner/Failure/CalculationFuelChoice';
import {CalculationProblemKind} from '@src/Model/Planner/Failure/CalculationProblemKind';

/** One reason a calculation failed, with what the fix buttons need. Stored with the plan, so it reads the same after a reload. */
export interface CalculationProblem
{

	readonly kind: CalculationProblemKind;
	readonly text: string;
	readonly itemClassName?: string;
	readonly needed?: number;
	readonly limit?: number;
	/** Older stored failures name one fuel here; newer ones use `fuels`. */
	readonly fuelItemClassName?: string;
	readonly generatorClassName?: string;
	/** Every fuel to turn on so the item can be made, the fuel's own chain included. */
	readonly fuels?: readonly CalculationFuelChoice[];

}
