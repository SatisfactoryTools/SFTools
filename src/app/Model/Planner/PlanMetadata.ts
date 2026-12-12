import {CalculationFailure} from '@src/Model/Planner/Failure/CalculationFailure';

export interface PlanMetadata
{

	readonly graphDirty: boolean;

	readonly achievedMaximums?: Record<string, number>;

	readonly recalculationNeeded?: boolean;

	/** The last calculation failed; the graph is the last result that worked. */
	readonly calculationFailure?: CalculationFailure;

}
