/** The view the last fit left, to tell whether the user has panned or zoomed since. */
export interface GraphFitView
{
	readonly zoom: number;
	readonly tx: number;
	readonly ty: number;
	/** The Fit button (whole graph) rather than the automatic fit (readable zoom). */
	readonly whole: boolean;
}
