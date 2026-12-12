import {Injectable} from '@angular/core';
import {ItemForm} from '@src/Model/API/Schema/Data/Parts/ItemForm';
import {Data} from '@src/Model/Data/Data';
import {Building} from '@src/Model/Data/Entities/Building';
import {Item} from '@src/Model/Data/Entities/Item';
import {Fuel} from '@src/Model/Data/Entities/Parts/Fuel';
import {CalculationFuelChoice} from '@src/Model/Planner/Failure/CalculationFuelChoice';
import {CalculationProblem} from '@src/Model/Planner/Failure/CalculationProblem';
import {Plan} from '@src/Model/Planner/Plan';
import {ProducibleItemsResolver} from '@src/Model/Planner/Solver/ProducibleItemsResolver';
import {FuelTrace} from '@src/Model/Planner/Solver/FuelTrace';
import {Node} from '@src/Model/Planner/Solver/Response/Node';

/** Finds requests that can't be made because they need an item only a burning generator gives off, like Uranium Waste. */
@Injectable({providedIn: 'root'})
export class FuelByproductDiagnoser
{

	// Fuel chains in the game are two deep (uranium → plutonium → ficsonium); mods get some room on top.
	private static readonly MAX_DEPTH = 6;

	public constructor(
		private readonly producible: ProducibleItemsResolver,
	)
	{
	}

	public problemFor(plan: Plan, data: Data, lockedNodes: Node[], target: Item): CalculationProblem | null
	{
		const sources = this.sources(data);
		const available = this.producible.resolve(plan, data, lockedNodes);
		const waste = this.neededWaste(plan, data, lockedNodes, target.className, available, sources);
		if (waste === null) {
			return null;
		}
		const fuels = this.fuelsToTurnOn(plan, data, lockedNodes, target.className, sources);
		return {
			kind: 'fuel-byproduct',
			itemClassName: waste.className,
			fuels: fuels ?? undefined,
			text: this.text(data, target, waste, sources.get(waste.className) ?? []),
		};
	}

	/** Generator fuels by the item they give off. */
	private sources(data: Data): Map<string, {generator: Building; fuel: Fuel}[]>
	{
		const sources = new Map<string, {generator: Building; fuel: Fuel}[]>();
		for (const generator of data.getPowerGenerators()) {
			for (const fuel of generator.fuel) {
				if (fuel.byproduct !== null) {
					const list = sources.get(fuel.byproduct.className) ?? [];
					list.push({generator, fuel});
					sources.set(fuel.byproduct.className, list);
				}
			}
		}
		return sources;
	}

	private neededWaste(plan: Plan, data: Data, lockedNodes: Node[], target: string, available: Set<string>,
		sources: Map<string, {generator: Building; fuel: Fuel}[]>): Item | null
	{
		for (const [className, list] of sources) {
			if (!available.has(className) && this.producible.resolve(plan, data, lockedNodes, [className]).has(target)) {
				return list[0].fuel.byproduct;
			}
		}
		return null;
	}

	/** Turns fuels on one by one, following each fuel back to the waste it needs, until the target can be made. */
	private fuelsToTurnOn(plan: Plan, data: Data, lockedNodes: Node[], target: string,
		sources: Map<string, {generator: Building; fuel: Fuel}[]>): CalculationFuelChoice[] | null
	{
		const trace: FuelTrace = {plan, data, lockedNodes, sources, added: []};
		return this.need(trace, target, 0) && trace.added.length > 0 ? trace.added : null;
	}

	private need(trace: FuelTrace, className: string, depth: number): boolean
	{
		if (this.makes(trace, className)) {
			return true;
		}
		if (depth > FuelByproductDiagnoser.MAX_DEPTH) {
			return false;
		}
		const available = this.producible.resolve(trace.plan, trace.data, trace.lockedNodes);
		const waste = this.neededWaste(trace.plan, trace.data, trace.lockedNodes, className, available, trace.sources);
		if (waste === null) {
			return false;
		}
		for (const {generator, fuel} of trace.sources.get(waste.className) ?? []) {
			const enabled = trace.plan.settings.enabledFuels?.[generator.className] ?? [];
			if (!enabled.includes(fuel.item.className)) {
				trace.plan = {...trace.plan, settings: {...trace.plan.settings, enabledFuels: {
					...(trace.plan.settings.enabledFuels ?? {}),
					[generator.className]: [...enabled, fuel.item.className].sort(),
				}}};
				trace.added.push({generatorClassName: generator.className, fuelItemClassName: fuel.item.className});
			}
			this.need(trace, fuel.item.className, depth + 1);
			if (fuel.supplementalItem !== null) {
				this.need(trace, fuel.supplementalItem.className, depth + 1);
			}
			if (this.makes(trace, className)) {
				return true;
			}
		}
		return false;
	}

	private makes(trace: FuelTrace, className: string): boolean
	{
		return this.producible.resolve(trace.plan, trace.data, trace.lockedNodes).has(className);
	}

	private text(data: Data, target: Item, waste: Item, list: {generator: Building; fuel: Fuel}[]): string
	{
		const fromRecipe = data.getRecipesForMachines().some(recipe => recipe.products.some(product => product.item.className === waste.className));
		const origin = list
			.map(({generator, fuel}) => `${FuelByproductDiagnoser.plural(generator.name)} burning ${FuelByproductDiagnoser.pluralItem(fuel.item)}`)
			.join(' or ');
		const comes = fromRecipe ? 'comes' : 'only comes';
		if (target.className === waste.className) {
			return `${waste.name} ${comes} from ${origin}.`;
		}
		const verb = FuelByproductDiagnoser.countable(target) ? 'need' : 'needs';
		return `${FuelByproductDiagnoser.pluralItem(target)} ${verb} ${waste.name}. It ${comes} from ${origin}.`;
	}

	private static countable(item: Item): boolean
	{
		return item.form === ItemForm.Solid && !/(s|ium|Waste|Residue|Matter|Powder|Dust)$/.test(item.name);
	}

	private static pluralItem(item: Item): string
	{
		return FuelByproductDiagnoser.countable(item) ? `${item.name}s` : item.name;
	}

	private static plural(name: string): string
	{
		return name.endsWith('s') ? name : `${name}s`;
	}

}
