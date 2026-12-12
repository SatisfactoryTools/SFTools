export interface SelectionTotals
{

	/** Recipe machines, whole generators and every building of the selected subplans. */
	readonly buildings: number;

	/** Average power in MW. */
	readonly powerUse: number;
	readonly powerProduction: number;

	readonly sloops: number;
	readonly shards: number;

}
