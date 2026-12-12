import {Data} from '@src/Model/Data/Data';
import {Building} from '@src/Model/Data/Entities/Building';
import {Fuel} from '@src/Model/Data/Entities/Parts/Fuel';
import {CalculationFuelChoice} from '@src/Model/Planner/Failure/CalculationFuelChoice';
import {Plan} from '@src/Model/Planner/Plan';
import {Node} from '@src/Model/Planner/Solver/Response/Node';

/** Working state while FuelByproductDiagnoser turns fuels on: the plan as it would be, and what was turned on so far. */
export interface FuelTrace
{

	plan: Plan;
	readonly data: Data;
	readonly lockedNodes: Node[];
	readonly sources: Map<string, {generator: Building; fuel: Fuel}[]>;
	readonly added: CalculationFuelChoice[];

}
