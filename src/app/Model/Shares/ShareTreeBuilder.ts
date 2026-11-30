import {Injectable} from '@angular/core';
import {Folder} from '@src/Model/Planner/Folder';
import {Plan} from '@src/Model/Planner/Plan';
import {PlanDataSerializer} from '@src/Model/Planner/PlanDataSerializer';
import {PlanManager} from '@src/Model/Planner/PlanManager';
import {PlanStore} from '@src/Model/Planner/PlanStore';
import {PortableFolderNode} from '@src/Model/Shares/PortableFolderNode';
import {PortablePlanNode} from '@src/Model/Shares/PortablePlanNode';

@Injectable({providedIn: 'root'})
export class ShareTreeBuilder
{

	public plan(plan: Plan, store: PlanStore): PortablePlanNode
	{
		return this.planNode(plan, store, new Set());
	}

	public folder(folder: Folder, store: PlanStore): PortableFolderNode
	{
		return this.folderNode(folder, store, new Set());
	}

	/** `ancestors`: a corrupted cycle ends the recursion instead of hanging the browser. */
	private planNode(plan: Plan, store: PlanStore, ancestors: ReadonlySet<string>): PortablePlanNode
	{
		const path = new Set([...ancestors, plan.id]);
		return {
			id: plan.id,
			name: plan.name,
			data: PlanDataSerializer.plan(plan),
			subplans: store.plans
				.filter(candidate => candidate.parentPlanId === plan.id && !path.has(candidate.id))
				.sort(PlanManager.bySiblingOrder)
				.map(subplan => this.planNode(subplan, store, path)),
		};
	}

	private folderNode(folder: Folder, store: PlanStore, ancestors: ReadonlySet<string>): PortableFolderNode
	{
		const path = new Set([...ancestors, folder.id]);
		return {
			id: folder.id,
			name: folder.name,
			data: PlanDataSerializer.folder(folder),
			children: store.folders
				.filter(candidate => candidate.parentId === folder.id && !path.has(candidate.id))
				.sort(PlanManager.bySiblingOrder)
				.map(child => this.folderNode(child, store, path)),
			plans: store.plans
				.filter(plan => plan.folderId === folder.id && plan.parentPlanId === null)
				.sort(PlanManager.bySiblingOrder)
				.map(plan => this.planNode(plan, store, path)),
		};
	}

}
