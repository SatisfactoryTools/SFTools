import {Injectable} from '@angular/core';
import {Data} from '@src/Model/Data/Data';
import {Item} from '@src/Model/Data/Entities/Item';
import {Recipe} from '@src/Model/Data/Entities/Recipe';
import {PlanBreakdownService} from '@src/Model/Planner/Breakdown/PlanBreakdownService';
import {EnabledRecipesResolver} from '@src/Model/Planner/EnabledRecipesResolver';
import {ExtraPowerResolver} from '@src/Model/Planner/ExtraPowerResolver';
import {Formulas} from '@src/Model/Planner/Formulas';
import {MachineWeight} from '@src/Model/Planner/MachineWeight';
import {OptimisationDefaults} from '@src/Model/Planner/OptimisationDefaults';
import {Plan} from '@src/Model/Planner/Plan';
import {PlanManager} from '@src/Model/Planner/PlanManager';
import {ResourcePoolService} from '@src/Model/Planner/Pool/ResourcePoolService';
import {SubplanSharingService} from '@src/Model/Planner/Pool/SubplanSharingService';
import {ResourceWeightResolver} from '@src/Model/Planner/ResourceWeightResolver';
import {SloopAccuracy} from '@src/Model/Planner/SloopAccuracy';
import {SloopBudgetService} from '@src/Model/Planner/SloopBudgetService';
import {SpecialClasses} from '@src/Model/Planner/SpecialClasses';
import {SubplanIOResolver} from '@src/Model/Planner/SubplanIOResolver';
import {LpVariables} from '@src/Model/Planner/Solver/Lp/LpVariables';
import {GeneratorFuelOption} from '@src/Model/Planner/Solver/Request/GeneratorFuelOption';
import {InputSource} from '@src/Model/Planner/Solver/Request/InputSource';
import {MaximiseCategory} from '@src/Model/Planner/Solver/Request/MaximiseCategory';
import {MaximiseTarget} from '@src/Model/Planner/Solver/Request/MaximiseTarget';
import {OptimisationTarget} from '@src/Model/Planner/Solver/Request/OptimisationTarget';
import {SolverRequest} from '@src/Model/Planner/Solver/Request/SolverRequest';
import {SubplanBlock} from '@src/Model/Planner/Solver/Request/SubplanBlock';
import {Node} from '@src/Model/Planner/Solver/Response/Node';
import {SubplanNode} from '@src/Model/Planner/Solver/Response/SubplanNode';
import {SolveOptions} from '@src/Model/Planner/Solver/SolveOptions';
import {SolveSettingsError} from '@src/Model/Planner/Solver/SolveSettingsError';

@Injectable({providedIn: 'root'})
export class SolverRequestBuilder
{

	/** Somersloops turn the model into a MIP; high accuracy can genuinely take minutes. */
	private static readonly SLOOP_ACCURACY: Record<SloopAccuracy, {mipRelGap: number; timeoutMs: number}> = {
		low: {mipRelGap: 0.5, timeoutMs: 240_000},
		medium: {mipRelGap: 0.1, timeoutMs: 960_000},
		high: {mipRelGap: 0.05, timeoutMs: 4800_000},
	};

	/** The maximised rate is the answer the user reads, so the sloop accuracy's gap must not shave it (5% of 20000/min is 1000/min). */
	private static readonly MAXIMISE_MIP_REL_GAP = 1e-6;
	private static readonly MAXIMISE_TIME_LIMIT_MS = 60_000;

	public constructor(
		private readonly enabledRecipes: EnabledRecipesResolver,
		private readonly breakdown: PlanBreakdownService,
		private readonly sloopBudget: SloopBudgetService,
		private readonly pool: ResourcePoolService,
		private readonly resourceWeights: ResourceWeightResolver,
		private readonly extraPower: ExtraPowerResolver,
		private readonly planManager: PlanManager,
		private readonly subplanIO: SubplanIOResolver,
		private readonly sharing: SubplanSharingService,
	)
	{
	}

	public build(plan: Plan, data: Data, optimisation: OptimisationTarget, blocks: SubplanBlock[] = []): SolverRequest
	{
		// Fixed subplans are built whatever happens, so what they use comes off the budget up front, never below zero:
		// a subplan saved before budgets were shared may use more than its parent has.
		const fixed = blocks.filter(block => block.fixed);
		const limits = {...this.pool.effectiveLimits(plan)};
		fixed.forEach(block => block.sharedMines.forEach((amount, className) => {
			if (limits[className] !== undefined) {
				limits[className] = Math.max(0, limits[className] - amount);
			}
		}));
		const fixedSloops = fixed.reduce((sum, block) => sum + block.sharedSloops, 0);
		return {
			optimisation,
			maximise: null,
			carryInputs: [],
			recipes: this.allowedRecipes(plan, data),
			// Maximised rows never become hard targets here; the maximise loop handles them itself.
			productions: plan.requests
				.filter(request => (request.mode ?? 'rate') === 'rate')
				.filter(request => request.itemClassName !== SpecialClasses.PowerTarget
					&& request.itemClassName !== SpecialClasses.SinkPointsTarget)
				.filter(request => Number.isFinite(request.ratePerMinute))
				.map(request => ({
					item: data.getItemByClassName(request.itemClassName) as Item,
					amount: request.ratePerMinute,
				})),
			inputs: this.inputSources(plan, data),
			maxSloops: Math.max(0, this.machineSloops(plan) - Math.round(fixedSloops)),
			defaultClockSpeed: Formulas.clampClock(plan.settings.defaultClockSpeed ?? 100),
			recipeClockSpeeds: this.clockSpeeds((plan.settings.recipeClockSpeeds ?? []).map(entry => [entry.recipeClassName, entry.clockSpeed])),
			machineClockSpeeds: this.clockSpeeds((plan.settings.machineClockSpeeds ?? []).map(entry => [entry.machineClassName, entry.clockSpeed])),
			generatorClockSpeeds: this.generatorClockSpeeds(plan),
			resourceLimits: limits,
			generators: this.enabledGenerators(plan, data),
			extraPower: this.extraPower.resolve(plan.settings),
			powerDemand: this.powerDemand(plan),
			producePowerForFactory: plan.settings.producePowerForFactory ?? false,
			excessPowerFraction: (plan.settings.excessPowerPercent ?? 10) / 100,
			disabledByproducts: plan.settings.disabledByproducts ?? [],
			sinkableItems: this.sinkableItems(plan, data),
			sinkPointsDemand: this.sinkPointsDemand(plan),
			subplanBlocks: blocks,
		};
	}

	public subplanBlocks(lockedNodes: Node[]): SubplanBlock[]
	{
		return lockedNodes
			.filter((node): node is SubplanNode => node instanceof SubplanNode)
			.map(node => this.subplanBlock(node));
	}

	private subplanBlock(node: SubplanNode): SubplanBlock
	{
		const fixed = node.sizing === 'fixed';
		const io = fixed ? {inputs: node.inputs, outputs: node.outputs} : this.subplanIO.unitIO(node);
		// One unit of a following node is the node as built now, one unit of copies is a single copy.
		const factor = node.sizing === 'copies' ? 1 : Math.max(1, node.buildCount);
		const subplan = this.planManager.findPlan(node.subplanId);
		const totals = this.breakdown.subplanTotals(node.subplanId);
		return {
			nodeId: node.id,
			variable: fixed ? LpVariables.locked(node) : LpVariables.block(node.id),
			fixed,
			integer: node.sizing === 'copies',
			inputs: io.inputs,
			outputs: io.outputs,
			netPower: (totals.consumption - totals.production) * factor,
			mines: this.scaled(totals.mines, factor),
			sharedMines: subplan !== null && this.sharing.sharesResources(subplan) ? this.scaled(this.sharing.sharedMines(subplan), factor) : new Map(),
			sharedSloops: subplan !== null && this.sharing.sharesSloops(subplan) ? this.sharing.sharedSloops(subplan) * factor : 0,
			machines: totals.machines * factor,
		};
	}

	private scaled(amounts: Map<string, number>, factor: number): Map<string, number>
	{
		return new Map([...amounts].map(([className, amount]) => [className, amount * factor]));
	}

	/** The UI enforces a single maximised category, but synced data may not. */
	public maximiseTarget(plan: Plan, data: Data): MaximiseTarget | null
	{
		const rows = plan.requests.filter(request => request.mode === 'maximise' && request.itemClassName !== '');
		if (rows.length === 0) {
			return null;
		}
		const categories = new Set<MaximiseCategory>(rows.map(row => this.categoryOf(row.itemClassName)));
		if (categories.size > 1) {
			throw new SolveSettingsError('Only one kind of request (items, power or sink points) can be set to make as much as possible at a time.', ['request']);
		}
		const category = [...categories][0];
		const items = category !== 'items' ? [] : [...new Set(rows.map(row => row.itemClassName))]
			.map(className => data.searchItemByClassName(className))
			.filter((item): item is Item => item !== undefined);
		return {category, items};
	}

	private categoryOf(itemClassName: string): MaximiseCategory
	{
		if (itemClassName === SpecialClasses.PowerTarget) {
			return 'power';
		}
		if (itemClassName === SpecialClasses.SinkPointsTarget) {
			return 'sinkPoints';
		}
		return 'items';
	}

	public solveOptions(request: SolverRequest, plan: Plan): SolveOptions
	{
		if (request.maxSloops <= 0) {
			// Whole copies of a subplan are the only whole numbers here, and few: solving them exactly is cheap, while the
			// default gap could stop at a worse count, since one copy more or less moves the total cost very little.
			return request.subplanBlocks.some(block => block.integer && !block.fixed) ? {workerOptions: {mipRelGap: 1e-7}} : {};
		}
		const chosen = SolverRequestBuilder.SLOOP_ACCURACY[plan.settings.sloopAccuracy ?? 'low'];
		return {workerOptions: {mipRelGap: chosen.mipRelGap}, timeoutMs: chosen.timeoutMs};
	}

	/** Options for the find-the-maximum solve; with no time-limited answer, fall back to solveOptions(). */
	public maximiseOptions(request: SolverRequest, plan: Plan): SolveOptions
	{
		const options = this.solveOptions(request, plan);
		if (request.maxSloops <= 0 || options.timeoutMs === undefined) {
			return options;
		}
		const timeLimitMs = Math.min(options.timeoutMs / 2, SolverRequestBuilder.MAXIMISE_TIME_LIMIT_MS);
		return {
			workerOptions: {mipRelGap: SolverRequestBuilder.MAXIMISE_MIP_REL_GAP, timeLimitSeconds: timeLimitMs / 1000},
			timeoutMs: options.timeoutMs,
		};
	}

	public optimisationTarget(plan: Plan, data: Data): OptimisationTarget
	{
		const settings = plan.settings.optimisation;
		const resourcesEnabled = settings?.rawResources ?? true;
		const powerEnabled = settings?.power ?? true;
		const machinesEnabled = settings?.machines ?? false;

		const rawResources = resourcesEnabled
			? this.resourceWeights.resolve(plan.settings, this.pool.effectiveLimits(plan), data)
			: {};

		return {
			rawResources,
			power: powerEnabled ? settings?.powerWeight ?? OptimisationDefaults.powerWeight : 0,
			machines: machinesEnabled ? settings?.machinesWeight ?? OptimisationDefaults.machinesWeight : 0,
			machineWeights: machinesEnabled ? this.machineWeightOverrides(settings?.machineWeights ?? []) : {},
			wholeMachines: (settings?.machineCounting ?? 'fractional') === 'whole',
			inputs: settings?.inputs ?? true,
		};
	}

	private machineWeightOverrides(entries: MachineWeight[]): Record<string, number>
	{
		const weights: Record<string, number> = {};
		for (const entry of entries) {
			if (entry.machineClassName !== '' && isFinite(entry.weight) && entry.weight >= 0) {
				weights[entry.machineClassName] = entry.weight;
			}
		}
		return weights;
	}

	/** A subplan sharing its parent's sloops gets what the parent leaves. */
	public sloopBudgetOf(plan: Plan, seen: ReadonlySet<string> = new Set()): number
	{
		const parent = this.sharing.parentOf(plan);
		if (parent !== null && this.sharing.sharesSloops(plan) && !seen.has(parent.id)) {
			return this.sharing.sloopsFromParent(plan, this.sloopBudgetOf(parent, new Set([...seen, plan.id])));
		}
		return Math.max(0, Math.round(plan.settings.maxSloops ?? 0));
	}

	private machineSloops(plan: Plan): number
	{
		const budget = this.sloopBudget.remaining(this.sloopBudgetOf(plan), plan.graph);
		return Math.max(0, budget - this.extraPower.resolve(plan.settings).sloopCost);
	}

	public powerDemand(plan: Plan): number
	{
		return this.demandOf(plan, SpecialClasses.PowerTarget);
	}

	public sinkPointsDemand(plan: Plan): number
	{
		return this.demandOf(plan, SpecialClasses.SinkPointsTarget);
	}

	private demandOf(plan: Plan, specialClass: string): number
	{
		return plan.requests
			.filter(request => request.itemClassName === specialClass && (request.mode ?? 'rate') === 'rate')
			.reduce((sum, request) => sum + request.ratePerMinute, 0);
	}

	public sinkableItems(plan: Plan, data: Data): Item[]
	{
		return (plan.settings.sinkableItems ?? [])
			.map(className => data.searchItemByClassName(className))
			.filter((item): item is Item => item !== undefined && item.isSinkable());
	}

	public allowedRecipes(plan: Plan, data: Data): Recipe[]
	{
		const enabled = this.enabledRecipes.resolve(plan.settings, data);
		return data.getRecipesForMachines().filter(recipe => enabled.has(recipe.className)
			&& !this.enabledRecipes.isDisabledByMachine(recipe, plan.settings));
	}

	public inputSources(plan: Plan, data: Data): InputSource[]
	{
		const byItem = new Map<string, InputSource>();
		for (const input of plan.inputs ?? []) {
			const item = data.searchItemByClassName(input.itemClassName);
			const amount = input.infinite === true ? Infinity : input.amount;
			if (!item || !(amount > 0)) {
				continue;
			}
			const weight = Math.max(0, input.weight ?? 0);
			const existing = byItem.get(item.className);
			if (existing) {
				existing.amount += amount;
				existing.weight = Math.min(existing.weight, weight);
			} else {
				byItem.set(item.className, {item, amount, weight});
			}
		}
		return [...byItem.values()];
	}

	private clockSpeeds(entries: [string, number][]): Record<string, number>
	{
		const clocks: Record<string, number> = {};
		for (const [className, clockSpeed] of entries) {
			if (className !== '' && isFinite(clockSpeed)) {
				clocks[className] = Formulas.clampClock(clockSpeed);
			}
		}
		return clocks;
	}

	private generatorClockSpeeds(plan: Plan): Record<string, number>
	{
		return this.clockSpeeds((plan.settings.generatorClockSpeeds ?? []).map(entry => [entry.generatorClassName, entry.clockSpeed]));
	}

	public enabledGenerators(plan: Plan, data: Data): GeneratorFuelOption[]
	{
		const options: GeneratorFuelOption[] = [];
		// The default clock is for production machines only; applying it here would silently reshape every power plant.
		const clocks = this.generatorClockSpeeds(plan);
		Object.entries(plan.settings.enabledFuels ?? {}).forEach(([generatorClass, fuelClasses]) => {
			const generator = data.searchBuildingByClassName(generatorClass);
			if (!generator) return;
			const clockSpeed = generator.canOverclock ? clocks[generatorClass] ?? 100 : 100;
			fuelClasses.forEach(fuelClass => {
				const fuel = generator.fuel.find(f => f.item.className === fuelClass);
				if (fuel) {
					options.push({generator, fuel, clockSpeed});
				}
			});
		});
		return options;
	}

}
