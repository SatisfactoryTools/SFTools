import {Injectable} from '@angular/core';
import {Data} from '@src/Model/Data/Data';
import {Plan} from '@src/Model/Planner/Plan';
import {ResourcePoolService} from '@src/Model/Planner/Pool/ResourcePoolService';
import {Node} from '@src/Model/Planner/Solver/Response/Node';
import {SolverRequestBuilder} from '@src/Model/Planner/Solver/SolverRequestBuilder';

/** Which items the plan's settings can make at all, ignoring amounts. */
@Injectable({providedIn: 'root'})
export class ProducibleItemsResolver
{

	public constructor(
		private readonly requests: SolverRequestBuilder,
		private readonly pool: ResourcePoolService,
	)
	{
	}

	/** `extra` counts as available from nowhere: used to ask "would this be makeable if X were there?". */
	public resolve(plan: Plan, data: Data, lockedNodes: Node[], extra: readonly string[] = []): Set<string>
	{
		const recipes = this.requests.allowedRecipes(plan, data);
		const limits = this.pool.effectiveLimits(plan);

		const producible = new Set<string>(extra);
		data.resources.forEach(className => {
			if ((limits[className] ?? Infinity) > 0) {
				producible.add(className);
			}
		});
		lockedNodes.forEach(node => node.outputs.forEach(io => producible.add(io.item.className)));
		this.requests.inputSources(plan, data).forEach(input => producible.add(input.item.className));

		const generatorPaths = this.requests.enabledGenerators(plan, data)
			.filter(option => option.fuel.byproduct !== null)
			.map(option => ({
				ingredients: [option.fuel.item, ...(option.fuel.supplementalItem ? [option.fuel.supplementalItem] : [])],
				product: option.fuel.byproduct!,
			}));

		let changed = true;
		while (changed) {
			changed = false;
			for (const recipe of recipes) {
				if (!recipe.ingredients.every(ingredient => producible.has(ingredient.item.className))) {
					continue;
				}
				for (const product of recipe.products) {
					if (!producible.has(product.item.className)) {
						producible.add(product.item.className);
						changed = true;
					}
				}
			}
			for (const path of generatorPaths) {
				if (!producible.has(path.product.className)
					&& path.ingredients.every(ingredient => producible.has(ingredient.className))) {
					producible.add(path.product.className);
					changed = true;
				}
			}
		}

		return producible;
	}

}
