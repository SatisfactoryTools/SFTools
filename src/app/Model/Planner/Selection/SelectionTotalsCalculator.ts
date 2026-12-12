import {Injectable} from '@angular/core';
import {PlanBreakdownService} from '@src/Model/Planner/Breakdown/PlanBreakdownService';
import {Formulas} from '@src/Model/Planner/Formulas';
import {PlanManager} from '@src/Model/Planner/PlanManager';
import {SelectionTotals} from '@src/Model/Planner/Selection/SelectionTotals';
import {GeneratorNode} from '@src/Model/Planner/Solver/Response/GeneratorNode';
import {Node} from '@src/Model/Planner/Solver/Response/Node';
import {RecipeNode} from '@src/Model/Planner/Solver/Response/RecipeNode';
import {SubplanNode} from '@src/Model/Planner/Solver/Response/SubplanNode';

/** Counts the way Results does (build cost and power), so the figures of a whole-plan selection match it. */
@Injectable({providedIn: 'root'})
export class SelectionTotalsCalculator
{

	public constructor(
		private readonly breakdown: PlanBreakdownService,
		private readonly planManager: PlanManager,
	)
	{
	}

	public totals(nodes: readonly Node[]): SelectionTotals
	{
		let buildings = 0;
		let powerUse = 0;
		let powerProduction = 0;
		let sloops = 0;
		let shards = 0;
		nodes.forEach(node => {
			if (node instanceof RecipeNode) {
				node.groups.forEach(group => {
					buildings += group.machines;
					sloops += group.machines * group.sloops;
					shards += group.machines * Formulas.powerShards(group.clockSpeed);
				});
				powerUse += node.powerDraw().average;
			} else if (node instanceof GeneratorNode) {
				buildings += node.wholeGenerators();
				shards += node.powerShards();
				powerProduction += node.powerProduction();
			} else if (node instanceof SubplanNode) {
				const plan = this.planManager.findPlan(node.subplanId);
				const builds = node.builds();
				if (plan === null || builds === 0) {
					return;
				}
				const totals = this.breakdown.subplanTotals(node.subplanId);
				this.breakdown.buildingsRecursive(plan).forEach(row => {
					buildings += row.machines * builds;
					shards += row.shards * builds;
				});
				sloops += totals.sloops * builds;
				powerUse += totals.consumption * builds;
				powerProduction += totals.production * builds;
			}
		});
		return {buildings, powerUse, powerProduction, sloops, shards};
	}

}
