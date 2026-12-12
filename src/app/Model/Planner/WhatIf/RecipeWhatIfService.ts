import {Injectable} from '@angular/core';
import {defer, map, Observable, of, switchMap} from 'rxjs';
import {Data} from '@src/Model/Data/Data';
import {Recipe} from '@src/Model/Data/Entities/Recipe';
import {VersionManager} from '@src/Model/Data/VersionManager';
import {EnabledRecipesResolver} from '@src/Model/Planner/EnabledRecipesResolver';
import {Graph} from '@src/Model/Planner/Graph/Graph';
import {Plan} from '@src/Model/Planner/Plan';
import {PlanSerializer} from '@src/Model/Planner/PlanSerializer';
import {ProductionSolverService} from '@src/Model/Planner/ProductionSolverService';
import {SpecialClasses} from '@src/Model/Planner/SpecialClasses';
import {Node} from '@src/Model/Planner/Solver/Response/Node';
import {RecipeNode} from '@src/Model/Planner/Solver/Response/RecipeNode';
import {SolverRequestBuilder} from '@src/Model/Planner/Solver/SolverRequestBuilder';
import {PlanTotals} from '@src/Model/Planner/WhatIf/PlanTotals';
import {PlanTotalsCalculator} from '@src/Model/Planner/WhatIf/PlanTotalsCalculator';
import {RecipeWhatIfResult} from '@src/Model/Planner/WhatIf/RecipeWhatIfResult';
import {RateFormatter} from '@src/Model/RateFormatter';

/**
 * Runs through the shared solver queue: the plan's own calculation waits for a running what-if (and the other way
 * round) instead of either one stopping the other.
 */
@Injectable({providedIn: 'root'})
export class RecipeWhatIfService
{

	private static readonly NOISE = 1e-6;

	public constructor(
		private readonly solver: ProductionSolverService,
		private readonly versionManager: VersionManager,
		private readonly serializer: PlanSerializer,
		private readonly enabledRecipes: EnabledRecipesResolver,
		private readonly requests: SolverRequestBuilder,
		private readonly totals: PlanTotalsCalculator,
		private readonly rateFormatter: RateFormatter,
	)
	{
	}

	public run(plan: Plan, recipe: Recipe): Observable<RecipeWhatIfResult>
	{
		return defer(() => {
			const data = this.versionManager.activeVersionData();
			if (data === null) {
				throw new Error('The game data is not loaded.');
			}
			const graph = this.graphOf(plan);
			const locked = (plan.settings.calculationMode ?? 'automatic') === 'manual-append'
				? []
				: graph?.nodes.filter(node => node.locked) ?? [];
			const base: Plan = {...plan, requests: plan.requests.filter(request => request.itemClassName !== '')};
			const enabled = this.enabledRecipes.resolve(plan.settings, data);
			enabled.delete(recipe.className);
			const without: Plan = {...base, settings: {...base.settings, enabledRecipes: [...enabled].sort()}};
			const keptLocks = locked.filter(node => !(node instanceof RecipeNode && node.recipe.className === recipe.className));

			return this.solve(without, data, keptLocks).pipe(
				switchMap(after => {
					if (after === null) {
						return of(this.impossible(without, data, recipe));
					}
					return this.baseline(base, data, graph, locked).pipe(
						map(before => before === null
							? {outcome: 'no-baseline' as const, changes: [], goalText: null, blockedItemName: null}
							: this.compare(plan, data, before, after)),
					);
				}),
			);
		});
	}

	/**
	 * A clean automatic result is exactly what a calculation with these settings gives, so it is the baseline.
	 * Anything else (edited by hand, out of date, manual mode) is calculated again so both sides are compared alike.
	 */
	public isCleanResult(plan: Plan): boolean
	{
		return (plan.settings.calculationMode ?? 'automatic') === 'automatic'
			&& !plan.metadata.graphDirty
			&& !(plan.metadata.recalculationNeeded ?? false)
			&& plan.metadata.calculationFailure === undefined
			&& (plan.graph?.nodes.length ?? 0) > 0;
	}

	private baseline(plan: Plan, data: Data, graph: Graph | null, locked: Node[]): Observable<PlanTotals | null>
	{
		if (graph !== null && this.isCleanResult(plan)) {
			return of(this.totals.totals(plan, data, graph.nodes, plan.metadata.achievedMaximums));
		}
		return this.solve(plan, data, locked);
	}

	private solve(plan: Plan, data: Data, locked: Node[]): Observable<PlanTotals | null>
	{
		return this.solver.solve(plan, locked).pipe(
			map(result => result.status === 'Optimal'
				? this.totals.totals(plan, data, [...locked, ...result.nodes], result.achievedMaximums)
				: null),
		);
	}

	private graphOf(plan: Plan): Graph | null
	{
		if (!plan.graph) {
			return null;
		}
		try {
			return this.serializer.reviveGraph(plan.graph);
		} catch {
			return null;
		}
	}

	private impossible(without: Plan, data: Data, recipe: Recipe): RecipeWhatIfResult
	{
		const product = recipe.products[0]?.item ?? null;
		const otherWay = product !== null && this.requests.allowedRecipes(without, data)
			.some(candidate => candidate.products.some(io => io.item.className === product.className));
		return {outcome: 'impossible', changes: [], goalText: null, blockedItemName: product !== null && !otherWay ? product.name : null};
	}

	private compare(plan: Plan, data: Data, before: PlanTotals, after: PlanTotals): RecipeWhatIfResult
	{
		const changes: string[] = [];

		const classNames = new Set([...before.resources.keys(), ...after.resources.keys()]);
		[...classNames]
			.map(className => ({className, delta: (after.resources.get(className) ?? 0) - (before.resources.get(className) ?? 0)}))
			.filter(entry => !this.rateFormatter.isZero(entry.delta))
			.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
			.forEach(entry => {
				const item = data.searchItemByClassName(entry.className) ?? null;
				const name = item?.name ?? entry.className;
				const unit = this.rateFormatter.unit(item);
				const amount = this.sign(entry.delta) + this.rateFormatter.amount(Math.abs(entry.delta));
				changes.push(unit.startsWith('/') ? `${amount} ${name}${unit}` : `${amount} ${unit} ${name}`);
			});

		const buildings = after.buildings - before.buildings;
		if (!this.rateFormatter.isZero(buildings)) {
			const count = this.rateFormatter.amount(Math.abs(buildings));
			changes.push(`${this.sign(buildings)}${count} ${count === '1' ? 'building' : 'buildings'}`);
		}

		const power = after.power - before.power;
		if (!this.rateFormatter.isZero(power)) {
			changes.push(`${this.sign(power)}${this.rateFormatter.power(Math.abs(power))}`);
		}

		Object.keys({...before.maximised, ...after.maximised}).forEach(key => {
			const from = before.maximised[key] ?? 0;
			const to = after.maximised[key] ?? 0;
			if (!this.rateFormatter.isZero(to - from)) {
				changes.push(`Most you can make of ${this.targetName(key, data)}: ${this.targetRate(from, key, data)} → ${this.targetRate(to, key, data)}`);
			}
		});

		const maximising = Object.keys(after.maximised).length > 0;
		return {outcome: 'changes', changes, goalText: maximising ? null : this.goalText(plan, before.goal, after.goal), blockedItemName: null};
	}

	private goalText(plan: Plan, before: number, after: number): string | null
	{
		const names = this.goalNames(plan);
		if (names.length === 0 || before <= RecipeWhatIfService.NOISE) {
			return null;
		}
		const percent = (after - before) / before * 100;
		const subject = names.length === 1 ? `Your goal (${names[0]})` : `Your goals (${names.join(', ')})`;
		const verb = names.length === 1 ? 'gets' : 'get';
		if (Math.abs(percent) < 0.5) {
			return `${subject} ${verb} about the same.`;
		}
		const amount = Math.abs(percent) < 10 ? Math.round(Math.abs(percent) * 10) / 10 : Math.round(Math.abs(percent));
		return `${subject} ${verb} ${this.rateFormatter.amount(amount)} % ${percent > 0 ? 'worse' : 'better'}.`;
	}

	private goalNames(plan: Plan): string[]
	{
		const optimisation = plan.settings.optimisation;
		const names: string[] = [];
		if (optimisation?.rawResources ?? true) {
			names.push('fewest raw resources');
		}
		if ((optimisation?.inputs ?? true) && plan.inputs.some(input => (input.weight ?? 0) > 0)) {
			names.push('least of your inputs');
		}
		if (optimisation?.power ?? true) {
			names.push('least power');
		}
		if (optimisation?.machines ?? false) {
			names.push('fewest buildings');
		}
		return names;
	}

	private targetName(key: string, data: Data): string
	{
		if (key === SpecialClasses.PowerTarget) {
			return 'power';
		}
		if (key === SpecialClasses.SinkPointsTarget) {
			return 'sink points';
		}
		return data.searchItemByClassName(key)?.name ?? key;
	}

	private targetRate(amount: number, key: string, data: Data): string
	{
		if (key === SpecialClasses.PowerTarget) {
			return this.rateFormatter.power(amount);
		}
		if (key === SpecialClasses.SinkPointsTarget) {
			return `${this.rateFormatter.amount(amount)} points/min`;
		}
		return this.rateFormatter.rate(amount, data.searchItemByClassName(key) ?? null);
	}

	private sign(delta: number): string
	{
		return delta > 0 ? '+' : '−';
	}

}
