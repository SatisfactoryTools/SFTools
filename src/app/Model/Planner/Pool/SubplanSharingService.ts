import {Injectable} from '@angular/core';
import {ExtraPowerResolver} from '@src/Model/Planner/ExtraPowerResolver';
import {RawGraphReader} from '@src/Model/Planner/Graph/RawGraphReader';
import {Plan} from '@src/Model/Planner/Plan';
import {PlanManager} from '@src/Model/Planner/PlanManager';
import {SettingsGroups} from '@src/Model/Planner/SettingsGroups';

/**
 * A subplan that shares its parent's resources or sloops draws from the parent's budget: the parent's calculation counts what
 * the subplan uses, and the subplan's own calculation gets what is left of the parent's budget, split over its builds.
 */
@Injectable({providedIn: 'root'})
export class SubplanSharingService
{

	public constructor(
		private readonly planManager: PlanManager,
		private readonly extraPower: ExtraPowerResolver,
	)
	{
	}

	public sharesResources(plan: Plan): boolean
	{
		return this.parentOf(plan) !== null && SettingsGroups.parentGroupsOf(plan).includes('resources');
	}

	public sharesSloops(plan: Plan): boolean
	{
		return this.parentOf(plan) !== null && SettingsGroups.parentGroupsOf(plan).includes('sloops');
	}

	public parentOf(plan: Plan): Plan | null
	{
		return plan.parentPlanId === null ? null : this.planManager.findPlan(plan.parentPlanId);
	}

	/** The plan and every subplan below it that draws from its resource budget. */
	public resourceTreeIds(plan: Plan): Set<string>
	{
		const ids = new Set<string>([plan.id]);
		const visit = (parentId: string): void => this.planManager.subplansOf(parentId)
			.filter(child => child.parentPlanId === parentId && this.sharesResources(child) && !ids.has(child.id))
			.forEach(child => {
				ids.add(child.id);
				visit(child.id);
			});
		visit(plan.id);
		return ids;
	}

	/** One build of the subplan: its own mines and those of the subplans that share its budget. */
	public sharedMines(plan: Plan, seen: ReadonlySet<string> = new Set()): Map<string, number>
	{
		const usage = RawGraphReader.mineAmounts(plan.graph);
		if (seen.has(plan.id)) {
			return usage;
		}
		const path = new Set([...seen, plan.id]);
		RawGraphReader.subplanNodes(plan.graph).forEach(node => {
			const child = this.planManager.findPlan(node.subplanId!);
			if (child === null || child.parentPlanId !== plan.id || !this.sharesResources(child)) {
				return;
			}
			const builds = RawGraphReader.builds(node);
			this.sharedMines(child, path).forEach((amount, className) => usage.set(className, (usage.get(className) ?? 0) + amount * builds));
		});
		return usage;
	}

	/** One build of the subplan: the sloops in its machines and augmenters, and those of the subplans that share its budget. */
	public sharedSloops(plan: Plan, seen: ReadonlySet<string> = new Set()): number
	{
		let total = this.ownSloops(plan);
		if (seen.has(plan.id)) {
			return total;
		}
		const path = new Set([...seen, plan.id]);
		RawGraphReader.subplanNodes(plan.graph).forEach(node => {
			const child = this.planManager.findPlan(node.subplanId!);
			if (child !== null && child.parentPlanId === plan.id && this.sharesSloops(child)) {
				total += this.sharedSloops(child, path) * RawGraphReader.builds(node);
			}
		});
		return total;
	}

	/** What is left of the parent's limits once the parent and the other subplans have taken theirs, per build of this subplan. */
	public limitsFromParent(plan: Plan, parentLimits: Record<string, number>): Record<string, number>
	{
		const parent = this.parentOf(plan)!;
		const used = this.parentUsageBesides(parent, plan.id, (child, builds, usage) =>
			this.sharedMines(child).forEach((amount, className) => usage.set(className, (usage.get(className) ?? 0) + amount * builds)));
		const builds = this.buildsIn(parent, plan.id);
		const limits: Record<string, number> = {};
		Object.entries(parentLimits).forEach(([className, limit]) => {
			limits[className] = Math.max(0, limit - (used.get(className) ?? 0)) / builds;
		});
		return limits;
	}

	public sloopsFromParent(plan: Plan, parentBudget: number): number
	{
		const parent = this.parentOf(plan)!;
		let used = this.ownSloops(parent);
		RawGraphReader.subplanNodes(parent.graph).forEach(node => {
			const child = this.planManager.findPlan(node.subplanId!);
			if (child !== null && child.id !== plan.id && child.parentPlanId === parent.id && this.sharesSloops(child)) {
				used += this.sharedSloops(child) * RawGraphReader.builds(node);
			}
		});
		return Math.max(0, Math.floor((parentBudget - used) / this.buildsIn(parent, plan.id)));
	}

	/** At least one: an idle or unplaced subplan is still calculated as one build. */
	public buildsIn(parent: Plan, subplanId: string): number
	{
		const builds = RawGraphReader.subplanNodes(parent.graph, subplanId)
			.reduce((sum, node) => sum + RawGraphReader.builds(node), 0);
		return Math.max(1, builds);
	}

	private parentUsageBesides(
		parent: Plan,
		subplanId: string,
		addChild: (child: Plan, builds: number, usage: Map<string, number>) => void,
	): Map<string, number>
	{
		const usage = RawGraphReader.mineAmounts(parent.graph);
		RawGraphReader.subplanNodes(parent.graph).forEach(node => {
			const child = this.planManager.findPlan(node.subplanId!);
			if (child !== null && child.id !== subplanId && child.parentPlanId === parent.id && this.sharesResources(child)) {
				addChild(child, RawGraphReader.builds(node), usage);
			}
		});
		return usage;
	}

	private ownSloops(plan: Plan): number
	{
		return RawGraphReader.sloops(plan.graph, false) + this.extraPower.resolve(plan.settings).sloopCost;
	}

}
