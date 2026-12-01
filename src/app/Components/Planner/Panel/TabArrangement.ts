export interface TabArrangement
{
	/** Indexes into the tab list, in display order. */
	readonly order: readonly number[];
	/** How many of `order` fit in the bar; the rest go to the overflow menu. */
	readonly count: number;
}
