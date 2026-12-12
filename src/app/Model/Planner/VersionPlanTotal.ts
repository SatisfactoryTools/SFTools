import {Version} from '@src/Model/API/Schema/Version';

export interface VersionPlanTotal
{
	readonly version: Version;
	readonly count: number;
}
