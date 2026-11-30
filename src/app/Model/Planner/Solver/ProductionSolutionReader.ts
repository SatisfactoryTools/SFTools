import {Injectable} from '@angular/core';
import {Data} from '@src/Model/Data/Data';
import {ExtraPowerResolver} from '@src/Model/Planner/ExtraPowerResolver';
import {GroupingMode} from '@src/Model/Planner/GroupingMode';
import {MachineBuilder} from '@src/Model/Planner/MachineBuilder';
import {MachineGroupNormalizer} from '@src/Model/Planner/MachineGroupNormalizer';
import {Plan} from '@src/Model/Planner/Plan';
import {SpecialClasses} from '@src/Model/Planner/SpecialClasses';
import {HighsSolution} from '@src/Model/Planner/Solver/HighsSolution';
import {SubplanBlock} from '@src/Model/Planner/Solver/Request/SubplanBlock';
import {AugmenterNode} from '@src/Model/Planner/Solver/Response/AugmenterNode';
import {ByproductNode} from '@src/Model/Planner/Solver/Response/ByproductNode';
import {GeneratorNode} from '@src/Model/Planner/Solver/Response/GeneratorNode';
import {InputNode} from '@src/Model/Planner/Solver/Response/InputNode';
import {MineNode} from '@src/Model/Planner/Solver/Response/MineNode';
import {Node} from '@src/Model/Planner/Solver/Response/Node';
import {ProductNode} from '@src/Model/Planner/Solver/Response/ProductNode';
import {SinkNode} from '@src/Model/Planner/Solver/Response/SinkNode';
import {SolverResponse} from '@src/Model/Planner/Solver/Response/SolverResponse';
import {SolverWorkerResponseType} from '@src/Model/Planner/Solver/Worker/SolverWorkerResponseType';

@Injectable({providedIn: 'root'})
export class ProductionSolutionReader
{

	public constructor(
		private readonly normalizer: MachineGroupNormalizer,
		private readonly builder: MachineBuilder,
		private readonly extraPower: ExtraPowerResolver,
	)
	{
	}

	public read(solution: HighsSolution, data: Data, groupingMode: GroupingMode): SolverResponse
	{
		console.log('Objective: ', solution.ObjectiveValue);
		return {
			status: this.status(solution.Status),
			nodes: this.nodes(this.columns(solution), data, groupingMode),
		};
	}

	public status(highsStatus: string): SolverWorkerResponseType
	{
		switch (highsStatus) {
			case 'Optimal': return 'Optimal';
			case 'Infeasible':
			case 'Primal infeasible or unbounded': return 'Infeasible';
			case 'Unbounded': return 'Unbounded';
			default: return 'Error';
		}
	}

	public columns(solution: HighsSolution): Map<string, number>
	{
		const columns = new Map<string, number>();
		(Object.values(solution.Columns) as unknown as {Primal: number, Name: string}[])
			// Snaps float dust; the grid must stay much finer than the warning tolerances,
			// since rounding each column independently unbalances items by rate × grid/2 per column.
			.forEach(column => columns.set(column.Name, Math.round(column.Primal * 1e9) / 1e9));
		return columns;
	}

	public nodes(columns: Map<string, number>, data: Data, groupingMode: GroupingMode): Node[]
	{
		return [...columns.entries()]
			.filter(([name, primal]) => this.isGraphColumn(name, primal))
			.map(([name, primal]) => this.node(name, primal, data, groupingMode));
	}

	private isGraphColumn(name: string, primal: number): boolean
	{
		return Math.abs(primal) > 1e-6
			&& !name.endsWith('_count')
			// Locked nodes pass through from the existing graph, never rebuilt.
			&& !name.startsWith('locked_') && !name.startsWith('block_')
			// Surpluses and the maximise loop's bookkeeping are not graph nodes (@Carry is netted into @Byproduct before parsing).
			&& name !== 'PowerSurplus' && name !== 'SinkPointsSurplus' && name !== 'MaxRate'
			&& !name.endsWith('@Carry')
			// Byproduct slack picks up feasibility-tolerance noise that would render as "0.00/min" nodes.
			&& !(name.endsWith('@Byproduct') && Math.abs(primal) < 0.0005);
	}

	private node(name: string, primal: number, data: Data, groupingMode: GroupingMode): Node
	{
		const id = crypto.randomUUID();
		const [recipeClass, type] = name.split('@');
		if (type?.startsWith('Gen%')) {
			// The clock is absent in plans solved before generators could be overclocked.
			const [generatorClass, generatorClock] = type.slice(4).split('#');
			const generator = data.getBuildingByClassName(generatorClass);
			const fuel = generator.fuel.find(f => f.item.className === recipeClass)!;
			return new GeneratorNode(id, primal, generator, fuel, generatorClock ? parseFloat(generatorClock) : 100);
		}
		switch (type) {
			case 'Mine':
				return new MineNode(id, primal, data.getItemByClassName(recipeClass));
			case 'Input':
				return new InputNode(id, primal, data.getItemByClassName(recipeClass));
			case 'Byproduct':
				return new ByproductNode(id, primal, data.getItemByClassName(recipeClass));
			case 'Product':
				return new ProductNode(id, primal, data.getItemByClassName(recipeClass));
			case 'Sink':
				return new SinkNode(id, primal, data.getItemByClassName(recipeClass));
			default:
				return this.recipeNode(id, recipeClass, type, primal, data, groupingMode);
		}
	}

	private recipeNode(id: string, recipeClass: string, type: string, primal: number, data: Data, groupingMode: GroupingMode): Node
	{
		const [machine, meta] = type.split('%');
		const [clockSpeed, sloops] = meta.split('#');
		const clock = parseFloat(clockSpeed);

		// The LP variable counts machines AT the column's clock; the target is machine-equivalents at 100%.
		// Slooped machines are pinned: sloops are scarce, so later resizing must not hand them out again.
		const sloopCount = parseInt(sloops);
		const pinned = sloopCount > 0 ? this.normalizer.generate(primal, clock, sloopCount, groupingMode) : [];
		return this.builder.node(
			id,
			primal * clock / 100,
			this.builder.automatic(groupingMode, clock, pinned),
			data.getBuildingByClassName(machine),
			data.getRecipeByClassName(recipeClass),
		);
	}

	public subplanSizes(columns: Map<string, number>, blocks: SubplanBlock[]): Record<string, number>
	{
		const sizes: Record<string, number> = {};
		blocks.filter(block => !block.fixed).forEach(block => {
			const value = Math.max(0, columns.get(block.variable) ?? 0);
			sizes[block.nodeId] = block.integer ? Math.round(value) : value;
		});
		return sizes;
	}

	/** Augmenters are constants in the LP, not a column, so their node is restated from the settings after every solve. */
	public augmenterNodes(plan: Plan, data: Data): Node[]
	{
		const augmenters = this.extraPower.resolve(plan.settings).augmenters;
		const building = this.extraPower.augmenterBuilding(data);
		if (augmenters.count === 0 || building === null) {
			return [];
		}
		return [new AugmenterNode(
			crypto.randomUUID(),
			augmenters.count,
			augmenters.boosted,
			building,
			data.searchItemByClassName(SpecialClasses.AlienPowerMatrixItem) ?? null,
		)];
	}

}
