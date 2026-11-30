import {OldGameVersion} from '@src/Model/OldTools/OldGameVersion';
import {OldProductionData} from '@src/Model/OldTools/OldProductionData';
import {Plan} from '@src/Model/Planner/Plan';

export interface ImportOldPlansRow
{
	readonly plan: Plan;
	readonly source: OldProductionData;
	readonly sourceVersion: OldGameVersion;
	readonly iconHash: string | null;
	readonly unknownCount: number;
	readonly madeFor: string | null;
	readonly selected: boolean;
}
