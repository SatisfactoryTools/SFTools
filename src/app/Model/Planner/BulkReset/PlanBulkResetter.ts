import {Injectable} from '@angular/core';
import {BulkResetCounts} from '@src/Model/Planner/BulkReset/BulkResetCounts';
import {BulkResetKind} from '@src/Model/Planner/BulkReset/BulkResetKind';
import {ClockSpeedResolver} from '@src/Model/Planner/ClockSpeedResolver';
import {Graph} from '@src/Model/Planner/Graph/Graph';
import {MachineBuild} from '@src/Model/Planner/MachineBuild';
import {MachineBuilder} from '@src/Model/Planner/MachineBuilder';
import {PlanSettings} from '@src/Model/Planner/PlanSettings';
import {GeneratorNode} from '@src/Model/Planner/Solver/Response/GeneratorNode';
import {Node} from '@src/Model/Planner/Solver/Response/Node';
import {RecipeNode} from '@src/Model/Planner/Solver/Response/RecipeNode';

/** Plan-wide undos of per-node choices: locks, clocks, done marks and pinned machine rows. */
@Injectable({providedIn: 'root'})
export class PlanBulkResetter
{

	public static readonly LABELS: Record<BulkResetKind, string> = {
		unlock: 'Unlock all nodes',
		clocks: 'Reset all clocks',
		done: 'Clear done marks',
		pins: 'Reset build pins',
	};

	public constructor(
		private readonly clocks: ClockSpeedResolver,
		private readonly builder: MachineBuilder,
	)
	{
	}

	public counts(graph: Graph, settings: PlanSettings): BulkResetCounts
	{
		return {
			unlock: graph.nodes.filter(node => node.locked && node.canToggleLock()).length,
			clocks: graph.nodes.filter(node => this.hasOwnClock(node, settings)).length,
			done: graph.nodes.filter(node => node.done).length + graph.edges.filter(edge => edge.done && !this.bothDone(graph, edge.sourceId, edge.targetId)).length,
			pins: graph.nodes.filter(node => node instanceof RecipeNode && this.hasPins(node.build)).length,
		};
	}

	/** Changes clocks and pins only through new node instances; locks and done marks are flags, flipped in place. */
	public apply(kind: BulkResetKind, graph: Graph, settings: PlanSettings): Graph
	{
		switch (kind) {
			case 'unlock':
				graph.nodes.forEach(node => {
					if (node.canToggleLock()) {
						node.locked = false;
					}
				});
				return graph;
			case 'done':
				graph.nodes.forEach(node => node.done = false);
				graph.edges.forEach(edge => edge.done = false);
				return graph;
			case 'clocks':
				return {nodes: graph.nodes.map(node => this.hasOwnClock(node, settings) ? this.withPlanClock(node, settings) : node), edges: graph.edges};
			case 'pins':
				return {
					nodes: graph.nodes.map(node => node instanceof RecipeNode && this.hasPins(node.build) ? this.withoutPins(node) : node),
					edges: graph.edges,
				};
		}
	}

	private bothDone(graph: Graph, sourceId: string, targetId: string): boolean
	{
		return graph.nodes.some(node => node.id === sourceId && node.done) && graph.nodes.some(node => node.id === targetId && node.done);
	}

	private hasPins(build: MachineBuild): boolean
	{
		return build.pinned.length > 0 || build.custom;
	}

	private hasOwnClock(node: Node, settings: PlanSettings): boolean
	{
		if (node instanceof GeneratorNode) {
			return node.clockSpeed !== this.clocks.forGenerator(node.generator);
		}
		if (!(node instanceof RecipeNode)) {
			return false;
		}
		const clock = this.clocks.forRecipeIn(settings, node.recipe, node.machine);
		const build = node.build;
		return build.rest.machines !== null || build.rest.clockSpeed !== clock || build.pinned.some(group => group.clockSpeed !== clock);
	}

	/** Same output as before: recipe targets stay, generators keep their power. */
	private withPlanClock(node: Node, settings: PlanSettings): Node
	{
		if (node instanceof GeneratorNode) {
			const clock = this.clocks.forGenerator(node.generator);
			return this.keepFlags(node, new GeneratorNode(node.id, node.amount * node.clockSpeed / clock, node.generator, node.fuel, clock));
		}
		const recipeNode = node as RecipeNode;
		const clock = this.clocks.forRecipeIn(settings, recipeNode.recipe, recipeNode.machine);
		const build: MachineBuild = {
			...recipeNode.build,
			pinned: recipeNode.build.pinned.map(group => ({...group, clockSpeed: clock})),
			rest: {...recipeNode.build.rest, clockSpeed: clock, machines: null},
		};
		return this.keepFlags(node, this.builder.node(node.id, recipeNode.target, build, recipeNode.machine, recipeNode.recipe));
	}

	private withoutPins(node: RecipeNode): Node
	{
		const build = this.builder.automatic(node.build.rest.mode, node.build.rest.clockSpeed);
		const rest = node.build.rest.machines !== null ? {...build.rest, machines: node.build.rest.machines} : build.rest;
		return this.keepFlags(node, this.builder.node(node.id, node.target, {...build, rest}, node.machine, node.recipe));
	}

	private keepFlags(from: Node, to: Node): Node
	{
		to.x = from.x;
		to.y = from.y;
		to.locked = from.locked;
		to.done = from.done;
		return to;
	}

}
