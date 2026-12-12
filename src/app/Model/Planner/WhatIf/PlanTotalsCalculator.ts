import {Injectable} from '@angular/core';
import {Data} from '@src/Model/Data/Data';
import {Plan} from '@src/Model/Planner/Plan';
import {GeneratorNode} from '@src/Model/Planner/Solver/Response/GeneratorNode';
import {InputNode} from '@src/Model/Planner/Solver/Response/InputNode';
import {MineNode} from '@src/Model/Planner/Solver/Response/MineNode';
import {Node} from '@src/Model/Planner/Solver/Response/Node';
import {RecipeNode} from '@src/Model/Planner/Solver/Response/RecipeNode';
import {SolverRequestBuilder} from '@src/Model/Planner/Solver/SolverRequestBuilder';
import {PlanTotals} from '@src/Model/Planner/WhatIf/PlanTotals';

/** Only this plan's own nodes count: a subplan node is the same on both sides of a comparison. */
@Injectable({providedIn: 'root'})
export class PlanTotalsCalculator
{

	public constructor(private readonly requests: SolverRequestBuilder)
	{
	}

	public totals(plan: Plan, data: Data, nodes: readonly Node[], maximised: Record<string, number> | undefined): PlanTotals
	{
		const optimisation = this.requests.optimisationTarget(plan, data);
		const inputWeights = new Map(plan.inputs.map(input => [input.itemClassName, Math.max(0, input.weight ?? 0)]));
		const resources = new Map<string, number>();
		let buildings = 0;
		let power = 0;
		let goal = 0;

		nodes.forEach(node => {
			if (node instanceof MineNode) {
				const className = node.item.className;
				resources.set(className, (resources.get(className) ?? 0) + node.amount);
				goal += (optimisation.rawResources[className] ?? 0) * node.amount;
			} else if (node instanceof InputNode) {
				if (optimisation.inputs) {
					goal += (inputWeights.get(node.item.className) ?? 0) * node.amount;
				}
			} else if (node instanceof RecipeNode) {
				const draw = node.powerDraw().average;
				buildings += node.amount;
				power += draw;
				const machineWeight = optimisation.machineWeights[node.machine.className] ?? optimisation.machines;
				goal += optimisation.power * draw + machineWeight * (optimisation.wholeMachines ? Math.ceil(node.amount - 1e-9) : node.amount);
			} else if (node instanceof GeneratorNode) {
				buildings += node.wholeGenerators();
				const machineWeight = optimisation.machineWeights[node.generator.className] ?? optimisation.machines;
				goal += machineWeight * (optimisation.wholeMachines ? node.wholeGenerators() : node.amount);
			}
		});

		return {resources, buildings, power, goal, maximised: maximised ?? {}};
	}

}
