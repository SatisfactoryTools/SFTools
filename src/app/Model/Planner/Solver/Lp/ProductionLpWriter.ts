import {Injectable} from '@angular/core';
import {Building} from '@src/Model/Data/Entities/Building';
import {Recipe} from '@src/Model/Data/Entities/Recipe';
import {Data} from '@src/Model/Data/Data';
import {Formulas} from '@src/Model/Planner/Formulas';
import {SpecialClasses} from '@src/Model/Planner/SpecialClasses';
import {LpItemRows} from '@src/Model/Planner/Solver/Lp/LpItemRows';
import {LpPowerTerms} from '@src/Model/Planner/Solver/Lp/LpPowerTerms';
import {LpVariables} from '@src/Model/Planner/Solver/Lp/LpVariables';
import {OptimisationTarget} from '@src/Model/Planner/Solver/Request/OptimisationTarget';
import {SolverRequest} from '@src/Model/Planner/Solver/Request/SolverRequest';
import {SubplanBlock} from '@src/Model/Planner/Solver/Request/SubplanBlock';
import {GeneratorNode} from '@src/Model/Planner/Solver/Response/GeneratorNode';
import {Node} from '@src/Model/Planner/Solver/Response/Node';
import {RecipeNode} from '@src/Model/Planner/Solver/Response/RecipeNode';

@Injectable({providedIn: 'root'})
export class ProductionLpWriter
{

	public static hasMachineGoal(optimisation: OptimisationTarget): boolean
	{
		return optimisation.machines > 0 || Object.values(optimisation.machineWeights).some(weight => weight > 0);
	}

	public write(request: SolverRequest, data: Data, lockedNodes: Node[] = []): string
	{
		const lines: string[] = ['\\\\ Production Plan', 'Minimize'];
		// Integer "_count >= column" companions, shared by somersloops and whole-machine counting.
		const countedColumns = new Set<string>();
		const objectiveLine = lines.length;
		const tieBreak = request.maximise === null ? this.tieBreakCost(request) : 0;
		// solve() guarantees at least one enabled goal; a maximise LP leaves them to the follow-up fixed-rate solve.
		const objective = request.maximise === null ? this.objectiveTerms(request, data, countedColumns, tieBreak) : [];
		// Byproduct terms are added to the objective once the item rows are known.
		lines.push(request.maximise === null ? '' : '- 1 MaxRate');

		lines.push('\nSubject To');

		const sloopedRecipes = new Map<string, number>();
		const power = new LpPowerTerms();
		const sinkTerms: string[] = [];
		const rows = this.itemRows(request, data, lockedNodes, sloopedRecipes, power, sinkTerms);
		const byproducts = this.writeItemRows(lines, rows, request, data);

		if (request.maximise === null) {
			byproducts.forEach(byproduct => objective.push(tieBreak + ' ' + byproduct + '@Byproduct'));
			lines[objectiveLine] = objective.join('\n+ ');
		}

		request.maximise?.items.forEach(item => {
			lines.push('\\\\ Maximise ' + item.className);
			lines.push(item.className + '@Maximise - 1 MaxRate = 0');
		});

		const powerBalance = this.hasPowerBalance(request, power);
		if (powerBalance) {
			lines.push(...this.powerBalance(request, power));
		}
		const sinkBalance = this.hasSinkBalance(request, sinkTerms);
		if (sinkBalance) {
			lines.push(...this.sinkBalance(request, sinkTerms));
		}

		sloopedRecipes.forEach((sloops, recipe) => countedColumns.add(recipe));
		countedColumns.forEach(column => lines.push(column + '_count - ' + column + ' >= 0'));

		const sizedBlocks = request.subplanBlocks.filter(block => !block.fixed);
		lines.push(...this.sloopBudget(request, sloopedRecipes, sizedBlocks));
		const sharedLimitRows = this.sharedLimits(lines, request, data, sizedBlocks);

		lines.push('\nBounds');
		lines.push(...this.bounds(request, data, lockedNodes, byproducts, powerBalance, sinkBalance, sharedLimitRows));

		const integerBlocks = sizedBlocks.filter(block => block.integer);
		if (countedColumns.size || integerBlocks.length) {
			lines.push('\nGeneral');
			countedColumns.forEach(column => {
				lines.push(column + '_count');
			});
			integerBlocks.forEach(block => lines.push(block.variable));
		}

		lines.push('End');

		return lines.join('\n');
	}

	/**
	 * Far below every real goal so it only picks between equally good answers,
	 * but kept above HiGHS's 1e-7 cost tolerance, under which it would be ignored.
	 */
	private tieBreakCost(request: SolverRequest): number
	{
		const optimisation = request.optimisation;
		const weights = [
			...Object.values(optimisation.rawResources),
			optimisation.power,
			optimisation.machines,
			...Object.values(optimisation.machineWeights),
			...(optimisation.inputs ? request.inputs.map(input => input.weight) : []),
		].filter(weight => weight > 0);
		const smallest = weights.length > 0 ? Math.min(...weights) : 1;
		return Math.max(1e-6, Math.min(1e-5, smallest * 1e-3));
	}

	private machineWeightFor(optimisation: OptimisationTarget, machine: Building): number
	{
		return optimisation.machineWeights[machine.className] ?? optimisation.machines;
	}

	private clockFor(request: SolverRequest, recipe: Recipe, machine: Building): number
	{
		return request.recipeClockSpeeds[recipe.className]
			?? request.machineClockSpeeds[machine.className]
			?? request.defaultClockSpeed;
	}

	private sloopVariants(request: SolverRequest, machine: Building): number
	{
		return Math.min(request.maxSloops, machine.sloopSlots);
	}

	private objectiveTerms(request: SolverRequest, data: Data, countedColumns: Set<string>, tieBreak: number): string[]
	{
		const objective: string[] = [];
		const optimisation = request.optimisation;
		Object.keys(optimisation.rawResources).forEach(className => {
			if (optimisation.rawResources[className] > 0) {
				objective.push(optimisation.rawResources[className] + ' ' + className + '@Mine');
			}
		});

		if (optimisation.inputs) {
			request.inputs.forEach(input => {
				if (input.weight > 0) {
					objective.push(input.weight + ' ' + input.item.className + '@Input');
				}
			});
		}

		if (optimisation.power > 0 || ProductionLpWriter.hasMachineGoal(optimisation)) {
			objective.push(...this.machineCostTerms(request, countedColumns));
		}

		objective.push(...this.subplanBlockCostTerms(request, tieBreak));

		// Unpriced mining would otherwise float free, so the solver could mine to the limit and dump it all as byproducts.
		data.resources.forEach(className => {
			if (!(optimisation.rawResources[className] > 0)) {
				objective.push(tieBreak + ' ' + className + '@Mine');
			}
		});
		return objective;
	}

	private machineCostTerms(request: SolverRequest, countedColumns: Set<string>): string[]
	{
		const terms: string[] = [];
		const optimisation = request.optimisation;
		const whole = optimisation.wholeMachines;
		request.recipes.forEach(recipe => {
			recipe.producedIn.forEach(machine => {
				const clockSpeed = this.clockFor(request, recipe, machine);
				const machineWeight = this.machineWeightFor(optimisation, machine);
				for (let sloops = 0; sloops <= this.sloopVariants(request, machine); sloops++) {
					const column = LpVariables.recipe(recipe, machine, clockSpeed, sloops);
					const power = optimisation.power * Formulas.machinePowerUsage(recipe, machine, clockSpeed, sloops);
					if (whole && machineWeight > 0) {
						countedColumns.add(column);
						if (power > 0) {
							terms.push(power + ' ' + column);
						}
						terms.push(machineWeight + ' ' + column + '_count');
					} else if (power + machineWeight > 0) {
						terms.push((power + machineWeight) + ' ' + column);
					}
				}
			});
		});
		request.generators.forEach(option => {
			const machineWeight = this.machineWeightFor(optimisation, option.generator);
			if (machineWeight <= 0) {
				return;
			}
			const column = LpVariables.generator(option);
			if (whole) {
				countedColumns.add(column);
				terms.push(machineWeight + ' ' + column + '_count');
			} else {
				terms.push(machineWeight + ' ' + column);
			}
		});
		return terms;
	}

	/** A sized subplan is priced by what it mines and draws, or the calculation would take its output as free. */
	private subplanBlockCostTerms(request: SolverRequest, tieBreak: number): string[]
	{
		const terms: string[] = [];
		request.subplanBlocks.filter(block => !block.fixed).forEach(block => {
			let cost = 0;
			block.mines.forEach((amount, className) => {
				const weight = request.optimisation.rawResources[className] ?? 0;
				cost += amount * (weight > 0 ? weight : tieBreak);
			});
			cost += Math.max(0, block.netPower) * request.optimisation.power;
			cost += block.machines * request.optimisation.machines;
			// A little cheaper than building the same thing here, so a near tie goes to the subplan the user placed.
			if (cost > 0) {
				terms.push((cost * 0.99) + ' ' + block.variable);
			}
		});
		return terms;
	}

	private itemRows(
		request: SolverRequest,
		data: Data,
		lockedNodes: Node[],
		sloopedRecipes: Map<string, number>,
		power: LpPowerTerms,
		sinkTerms: string[],
	): LpItemRows
	{
		const rows = new LpItemRows();
		const factoryDrawFactor = request.producePowerForFactory ? 1 + request.excessPowerFraction : 0;

		this.addRecipeTerms(rows, request, sloopedRecipes, power, factoryDrawFactor);
		this.addGeneratorTerms(rows, request, power);

		// Every raw resource gets a mine, whatever the goals: the weight map only prices them.
		data.resources.forEach(resourceClass => {
			rows.add(resourceClass, '1 ' + resourceClass + '@Mine');
		});

		request.inputs.forEach(input => {
			rows.add(input.item.className, '+ 1 ' + input.item.className + '@Input');
		});

		// Separate from @Input so the final graph can net carried byproducts against their source.
		request.carryInputs.forEach(input => {
			rows.add(input.item.className, '+ 1 ' + input.item.className + '@Carry');
		});

		request.sinkableItems.forEach(item => {
			const variable = item.className + '@Sink';
			rows.add(item.className, '- 1 ' + variable);
			sinkTerms.push('+ ' + Formulas.sinkPoints(item, 1) + ' ' + variable);
		});

		request.productions.forEach(production => rows.ensure(production.item.className));
		// An unproducible maximised item then correctly pins MaxRate to 0.
		request.maximise?.items.forEach(item => rows.ensure(item.className));

		this.addLockedNodeTerms(rows, lockedNodes, power, factoryDrawFactor);
		this.addSubplanBlockTerms(rows, request.subplanBlocks, power, factoryDrawFactor);

		// The matrix row is created even when nothing makes it, so the LP is infeasible instead of conjuring it.
		if (request.extraPower.matrixDemand > 0) {
			rows.ensure(SpecialClasses.AlienPowerMatrixItem);
		}
		return rows;
	}

	private addRecipeTerms(
		rows: LpItemRows,
		request: SolverRequest,
		sloopedRecipes: Map<string, number>,
		power: LpPowerTerms,
		factoryDrawFactor: number,
	): void
	{
		request.recipes.forEach(recipe => {
			recipe.producedIn.forEach(machine => {
				const clockSpeed = this.clockFor(request, recipe, machine);
				const speed = Formulas.referenceCycles(recipe, machine) * clockSpeed / 100;

				for (let sloops = 0; sloops <= this.sloopVariants(request, machine); sloops++) {
					const boost = Formulas.sloopOutputMultiplier(machine, sloops);
					const variable = LpVariables.recipe(recipe, machine, clockSpeed, sloops);

					recipe.ingredients.forEach(ingredient => {
						rows.add(ingredient.item.className, '- ' + (ingredient.amount * speed) + ' ' + variable);
					});

					recipe.products.forEach(product => {
						rows.add(product.item.className, '+ ' + (product.amount * speed * boost) + ' ' + variable);
					});

					if (factoryDrawFactor > 0) {
						const draw = Formulas.machinePowerUsage(recipe, machine, clockSpeed, sloops);
						if (draw > 0) {
							power.addDraw('- ' + (draw * factoryDrawFactor) + ' ' + variable);
						}
					}

					if (sloops > 0) {
						sloopedRecipes.set(variable, sloops);
					}
				}
			});
		});
	}

	private addGeneratorTerms(rows: LpItemRows, request: SolverRequest, power: LpPowerTerms): void
	{
		request.generators.forEach(option => {
			const {generator, fuel, clockSpeed} = option;
			const variable = LpVariables.generator(option);
			const burnRate = Formulas.generatorBurnRate(generator, fuel, clockSpeed);
			rows.add(fuel.item.className, '- ' + burnRate + ' ' + variable);
			if (fuel.supplementalItem !== null) {
				rows.add(fuel.supplementalItem.className, '- ' + Formulas.generatorSupplementalRate(generator, clockSpeed) + ' ' + variable);
			}
			if (fuel.byproduct !== null) {
				rows.add(fuel.byproduct.className, '+ ' + (burnRate * fuel.byproductAmount) + ' ' + variable);
			}
			power.addGeneration(Formulas.generatorPowerProduction(generator, 1, clockSpeed), variable);
		});
	}

	private addLockedNodeTerms(rows: LpItemRows, lockedNodes: Node[], power: LpPowerTerms, factoryDrawFactor: number): void
	{
		lockedNodes.forEach(node => {
			const variable = LpVariables.locked(node);
			node.inputs.forEach(io => rows.add(io.item.className, '- ' + io.maxAmount + ' ' + variable));
			node.outputs.forEach(io => rows.add(io.item.className, '+ ' + io.maxAmount + ' ' + variable));

			if (node instanceof GeneratorNode) {
				power.addGeneration(node.powerProduction(), variable);
			}

			if (factoryDrawFactor > 0 && node instanceof RecipeNode && node.averagePowerUsage() > 0) {
				power.addDraw('- ' + (node.averagePowerUsage() * factoryDrawFactor) + ' ' + variable);
			}
		});
	}

	private addSubplanBlockTerms(rows: LpItemRows, blocks: SubplanBlock[], power: LpPowerTerms, factoryDrawFactor: number): void
	{
		blocks.forEach(block => {
			block.inputs.forEach(io => rows.add(io.item.className, '- ' + io.maxAmount + ' ' + block.variable));
			block.outputs.forEach(io => rows.add(io.item.className, '+ ' + io.maxAmount + ' ' + block.variable));
			if (factoryDrawFactor > 0) {
				if (block.netPower > 0) {
					power.addDraw('- ' + (block.netPower * factoryDrawFactor) + ' ' + block.variable);
				} else if (block.netPower < 0) {
					// Goes to the draw side: the subplan's own augmenters already boosted this, the parent's percentage must not apply again.
					power.addDraw('+ ' + (-block.netPower) + ' ' + block.variable);
				}
			}
		});
	}

	private writeItemRows(lines: string[], rows: LpItemRows, request: SolverRequest, data: Data): string[]
	{
		const byproducts: string[] = [];
		const disabledByproducts = new Set(request.disabledByproducts);
		const matrixDemand = request.extraPower.matrixDemand;

		for (const [itemClass, usage] of rows.entries()) {
			lines.push('\\\\ ' + itemClass);
			lines.push(...usage);
			if (!disabledByproducts.has(itemClass)) {
				lines.push('- 1 ' + itemClass + '@Byproduct');
				byproducts.push(itemClass);
			}

			const item = data.getItemByClassName(itemClass);
			if (item && request.productions.some(production => production.item === item)) {
				lines.push('- 1 ' + itemClass + '@Product');
			}

			// Separate from @Product so an item can be fixed-rate and maximised at the same time.
			if (request.maximise?.items.some(maximised => maximised.className === itemClass)) {
				lines.push('- 1 ' + itemClass + '@Maximise');
			}

			const demand = matrixDemand > 0 && itemClass === SpecialClasses.AlienPowerMatrixItem ? matrixDemand : 0;
			lines.push(' = ' + demand);
		}
		return byproducts;
	}

	/** Emitted whenever there is demand, so an uncoverable request (no generators) is infeasible rather than ignored. */
	private hasPowerBalance(request: SolverRequest, power: LpPowerTerms): boolean
	{
		return !power.isEmpty() || request.powerDemand > 0 || request.maximise?.category === 'power' || request.extraPower.isActive;
	}

	private powerBalance(request: SolverRequest, power: LpPowerTerms): string[]
	{
		const extra = request.extraPower;
		const lines = ['\\\\ Power', ...power.lines(extra.multiplier), '- 1 PowerSurplus'];
		if (request.maximise?.category === 'power') {
			lines.push('- 1 MaxRate');
		}
		const free = (extra.geothermalPower.average + extra.flatBonus) * extra.multiplier;
		lines.push(' = ' + (request.powerDemand - free));
		return lines;
	}

	/** Same: emitted whenever there is demand, so an uncoverable request is infeasible. */
	private hasSinkBalance(request: SolverRequest, sinkTerms: string[]): boolean
	{
		return sinkTerms.length > 0 || request.sinkPointsDemand > 0 || request.maximise?.category === 'sinkPoints';
	}

	private sinkBalance(request: SolverRequest, sinkTerms: string[]): string[]
	{
		const lines = ['\\\\ SinkPoints', ...sinkTerms, '- 1 SinkPointsSurplus'];
		if (request.maximise?.category === 'sinkPoints') {
			lines.push('- 1 MaxRate');
		}
		lines.push(' = ' + request.sinkPointsDemand);
		return lines;
	}

	private sloopBudget(request: SolverRequest, sloopedRecipes: Map<string, number>, sizedBlocks: SubplanBlock[]): string[]
	{
		const terms: string[] = [];
		if (request.maxSloops > 0) {
			sloopedRecipes.forEach((sloops, recipe) => {
				terms.push(sloops + ' ' + recipe + '_count');
			});
		}
		sizedBlocks.filter(block => block.sharedSloops > 0).forEach(block => {
			terms.push('+ ' + block.sharedSloops + ' ' + block.variable);
		});
		return terms.length > 0 ? ['\\\\ Sloops', ...terms, ' <= ' + request.maxSloops] : [];
	}

	/** Resources a sized subplan mines from the parent's budget share the limit with the parent's own mines. */
	private sharedLimits(lines: string[], request: SolverRequest, data: Data, sizedBlocks: SubplanBlock[]): Set<string>
	{
		const shared = new Set<string>();
		Object.entries(request.resourceLimits).forEach(([className, limit]) => {
			const users = sizedBlocks.filter(block => (block.sharedMines.get(className) ?? 0) > 0);
			if (!data.resources.includes(className) || users.length === 0) {
				return;
			}
			shared.add(className);
			lines.push('\\\\ Limit ' + className);
			lines.push(className + '@Mine');
			users.forEach(block => lines.push('+ ' + block.sharedMines.get(className) + ' ' + block.variable));
			lines.push(' <= ' + limit);
		});
		return shared;
	}

	private bounds(
		request: SolverRequest,
		data: Data,
		lockedNodes: Node[],
		byproducts: string[],
		powerBalance: boolean,
		sinkBalance: boolean,
		sharedLimitRows: Set<string>,
	): string[]
	{
		const lines = byproducts.map(byproduct => byproduct + '@Byproduct >= 0');
		if (powerBalance) {
			lines.push('PowerSurplus >= 0');
		}
		if (sinkBalance) {
			lines.push('SinkPointsSurplus >= 0');
		}

		// A second bound on the same variable replaces the first, so rows of one item (and a maximised item's fixed rate) must be summed.
		const productTotals = new Map<string, number>();
		request.productions.forEach(production => {
			const className = production.item.className;
			productTotals.set(className, (productTotals.get(className) ?? 0) + production.amount);
		});
		productTotals.forEach((amount, className) => {
			lines.push(className + '@Product = ' + amount);
		});

		Object.entries(request.resourceLimits).forEach(([className, limit]) => {
			if (data.resources.includes(className) && !sharedLimitRows.has(className)) {
				lines.push(className + '@Mine <= ' + limit);
			}
		});

		request.inputs.filter(input => isFinite(input.amount)).forEach(input => {
			lines.push(input.item.className + '@Input <= ' + input.amount);
		});

		request.carryInputs.forEach(input => {
			lines.push(input.item.className + '@Carry <= ' + input.amount);
		});

		lockedNodes.forEach(node => {
			lines.push(LpVariables.locked(node) + ' = 1');
		});
		request.subplanBlocks.filter(block => block.fixed).forEach(block => {
			lines.push(block.variable + ' = 1');
		});
		return lines;
	}

}
