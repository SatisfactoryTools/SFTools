import {Plan} from '@src/Model/Planner/Plan';

export interface PlanItem
{
	readonly type: 'plan';
	readonly depth: number;
	readonly plan: Plan;
	readonly isEditing: boolean;
	readonly hasSubplans: boolean;
	readonly isOpen: boolean;
	readonly isSubplan: boolean;
}
