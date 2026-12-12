import {FolderPlansSortKey} from '@src/Components/Planner/Panels/Results/FolderPlans/FolderPlansSortKey';

export interface FolderPlansColumn
{
	readonly key: FolderPlansSortKey;
	readonly label: string;
	readonly numeric: boolean;
}
