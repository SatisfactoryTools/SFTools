import {Injectable} from '@angular/core';
import {catchError, map, Observable, of} from 'rxjs';
import {Data} from '@src/Model/Data/Data';
import {VersionManager} from '@src/Model/Data/VersionManager';
import {ProductionSolverService} from '@src/Model/Planner/ProductionSolverService';
import {ExtraPowerResolver} from '@src/Model/Planner/ExtraPowerResolver';
import {Plan} from '@src/Model/Planner/Plan';
import {ResourcePoolService} from '@src/Model/Planner/Pool/ResourcePoolService';
import {SpecialClasses} from '@src/Model/Planner/SpecialClasses';
import {Node} from '@src/Model/Planner/Solver/Response/Node';
import {SolverRequestBuilder} from '@src/Model/Planner/Solver/SolverRequestBuilder';

@Injectable({providedIn: 'root'})
export class SolveFailureDiagnoser
{

	private static readonly GENERIC = 'No solution. This cannot be made with the current recipes, resource limits and locked nodes.';

	public constructor(
		private readonly versionManager: VersionManager,
		private readonly requests: SolverRequestBuilder,
		private readonly extraPower: ExtraPowerResolver,
		private readonly pool: ResourcePoolService,
	)
	{
	}

	/** Takes the solver as an argument: injecting it would be circular, since it delegates its own diagnosis here. */
	public diagnose(plan: Plan, lockedNodes: Node[], solver: ProductionSolverService): Observable<string>
	{
		const generic = SolveFailureDiagnoser.GENERIC;
		const data = this.versionManager.activeVersionData();
		if (data === null) {
			return of(generic);
		}

		const reason = this.settingsReason(plan, data, lockedNodes);
		if (reason !== null) {
			return of(reason);
		}

		// Dropping the limits from a maximise plan makes it unbounded rather
		// than solvable, so the attribution re-solve only applies to fixed rates.
		const constrained = Object.keys(plan.settings.resourceLimits ?? {}).length > 0 || (plan.settings.disabledResources?.length ?? 0) > 0;
		if (constrained && this.requests.maximiseTarget(plan, data) === null) {
			const unlimited: Plan = {...plan, settings: {...plan.settings, resourceLimits: undefined, disabledResources: undefined}};
			const poolFolder = this.pool.status(plan) === null ? null : this.planFolderName(plan);
			return solver.solve(unlimited, lockedNodes).pipe(
				map(result => {
					if (result.status !== 'Optimal') {
						return generic;
					}
					return poolFolder === null
						? 'No solution: the raw resource limits are too low, or a needed resource is off. Change this in the Resources tab.'
						: `No solution: not enough shared raw resources are left in folder ${poolFolder}. `
							+ 'Raise the folder limits or make the other plans smaller.';
				}),
				// The re-solve is only a hint: a timeout (somersloop MIPs can run for an hour) must not surface as an error.
				catchError(() => of(generic)),
			);
		}

		return of(generic);
	}

	private settingsReason(plan: Plan, data: Data, lockedNodes: Node[]): string | null
	{
		const unproducible = this.findUnproducibleRequests(plan, data, lockedNodes);
		if (unproducible.length > 0) {
			return `No solution: ${unproducible.join(', ')} cannot be made with the enabled recipes and raw resources. Check the Recipes, Machines and Resources tabs.`;
		}

		const extra = this.extraPower.resolve(plan.settings);
		if ((this.requests.powerDemand(plan) > 0 || (plan.settings.producePowerForFactory ?? false))
			&& this.requests.enabledGenerators(plan, data).length === 0) {
			return 'No solution: power is needed (as a target or to run the factory) but no generator fuel is enabled'
				+ (extra.isActive ? ', and the geothermal generators and augmenters do not make enough' : '')
				+ '. Enable some fuels in the Power tab.';
		}

		if (extra.matrixDemand > 0
			&& !this.producibleItems(plan, data, lockedNodes).has(SpecialClasses.AlienPowerMatrixItem)) {
			const matrix = data.searchItemByClassName(SpecialClasses.AlienPowerMatrixItem)?.name ?? 'Alien Power Matrix';
			return `No solution: the boosted alien power augmenters need ${extra.matrixDemand}/min of ${matrix}, `
				+ 'which cannot be made with the enabled recipes and the available raw resources. '
				+ 'Check the Recipes, Machines and Resources tabs, or switch the augmenters back to the normal mode in the Power tab.';
		}

		if (this.requests.sinkPointsDemand(plan) > 0 && this.requests.sinkableItems(plan, data).length === 0) {
			return 'No solution: sink points are a target but no item may go into the sink. Enable some in the Sink tab.';
		}
		return null;
	}

	private planFolderName(plan: Plan): string
	{
		const folder = this.pool.poolFolderName(plan);
		return folder === null ? 'the folder' : `"${folder}"`;
	}

	private findUnproducibleRequests(plan: Plan, data: Data, lockedNodes: Node[]): string[]
	{
		const producible = this.producibleItems(plan, data, lockedNodes);

		return plan.requests
			.filter(request => request.itemClassName !== ''
				&& request.itemClassName !== SpecialClasses.PowerTarget
				&& request.itemClassName !== SpecialClasses.SinkPointsTarget)
			.filter(request => !producible.has(request.itemClassName))
			.map(request => data.searchItemByClassName(request.itemClassName)?.name ?? request.itemClassName);
	}

	private producibleItems(plan: Plan, data: Data, lockedNodes: Node[]): Set<string>
	{
		const recipes = this.requests.allowedRecipes(plan, data);
		const limits = this.pool.effectiveLimits(plan);

		const producible = new Set<string>();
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
