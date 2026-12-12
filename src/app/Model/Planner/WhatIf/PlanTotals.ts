export interface PlanTotals
{

	/** Raw resources mined, per item class, per minute. */
	readonly resources: ReadonlyMap<string, number>;
	readonly buildings: number;
	/** Average power use of the machines, in MW. */
	readonly power: number;
	/** The plan's optimisation goal priced the way the calculation prices it; lower is better. */
	readonly goal: number;
	readonly maximised: Readonly<Record<string, number>>;

}
