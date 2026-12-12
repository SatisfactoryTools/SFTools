import {CalculationModeOption} from '@src/Components/Planner/Panels/Calculator/CalculationModeOption';

export class CalculationModeOptions
{

	public static readonly ALL: readonly CalculationModeOption[] = [
		{mode: 'automatic', label: 'Automatic', description: 'Recalculates after every change'},
		{mode: 'manual-fresh', label: 'Manual (replace)', description: 'Replaces the current graph'},
		{mode: 'manual-upgrade', label: 'Manual (merge)', description: 'Adds to the current graph. Matching nodes are combined.'},
		{mode: 'manual-append', label: 'Manual (add)', description: 'Adds the result next to the current graph. Nothing is combined.'},
	];

}
