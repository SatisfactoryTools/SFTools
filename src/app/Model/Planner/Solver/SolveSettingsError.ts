import {CalculatorTab} from '@src/Components/Planner/Panels/Calculator/CalculatorTab';

/** A plan the user can fix in its settings - shown as-is, unlike unexpected errors. */
export class SolveSettingsError extends Error
{

	public constructor(message: string, public readonly tabs: readonly CalculatorTab[] = [])
	{
		super(message);
		this.name = 'SolveSettingsError';
	}

}
