/** One hidden copy of the tab strip, drawn in one look so its tabs can be measured. */
export interface CalculatorTabMeasure
{

	readonly id: string;

	readonly label: boolean;

	readonly counts: boolean;

	readonly active: boolean;

	readonly icons: boolean;

}
