import {ResourceUsageRow} from '@src/Model/Planner/Breakdown/ResourceUsageRow';
import {PowerDraw} from '@src/Model/Planner/PowerDraw';

export interface FolderPlanRow
{

	readonly planId: string;

	readonly name: string;

	readonly manual: boolean;

	readonly outdated: boolean;
	readonly failed: boolean;

	readonly consumption: PowerDraw;

	readonly production: number;

	readonly net: PowerDraw;

	readonly shards: number;

	readonly sloops: number;

	readonly buildings: number;

	/** Raw resources the plan uses, most first. */
	readonly resources: ResourceUsageRow[];

}
