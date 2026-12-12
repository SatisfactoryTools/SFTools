export interface LocalPlanEntry
{

	readonly id: string;

	readonly name: string;

	readonly folder: boolean;

	/** Plans inside a folder; 1 for a plan. */
	readonly planCount: number;

}
