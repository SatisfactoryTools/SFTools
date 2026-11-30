import {PurityCounts} from '@src/Model/API/Schema/World/PurityCounts';

export interface WorldResourceRow
{
	readonly className: string;
	readonly name: string;
	readonly iconHash: string | null;
	readonly solid: boolean;
	readonly hasNodes: boolean;
	readonly nodes: PurityCounts;
	readonly hasWells: boolean;
	cores: number;
	readonly satellites: PurityCounts;
	limit: number;
}
