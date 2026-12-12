import {Injectable} from '@angular/core';
import {Formulas} from '@src/Model/Planner/Formulas';
import {MachineBuild} from '@src/Model/Planner/MachineBuild';
import {MachineBuilder} from '@src/Model/Planner/MachineBuilder';
import {GeneratorNode} from '@src/Model/Planner/Solver/Response/GeneratorNode';
import {Node} from '@src/Model/Planner/Solver/Response/Node';
import {RecipeNode} from '@src/Model/Planner/Solver/Response/RecipeNode';

/** One clock for several nodes. Recipe nodes keep their target and generators their power, so only the machine counts change. */
@Injectable({providedIn: 'root'})
export class SelectionClockSetter
{

	public constructor(private readonly builder: MachineBuilder)
	{
	}

	public isClockable(node: Node): node is RecipeNode | GeneratorNode
	{
		return node instanceof RecipeNode || node instanceof GeneratorNode;
	}

	/** Read from the build, not the groups: a count-fitted rest runs its last machine slower than the clock that was set. */
	public commonClock(nodes: readonly Node[]): number | null
	{
		const clocks = new Set(nodes.flatMap(node => node instanceof RecipeNode
			? [...node.build.pinned.map(group => group.clockSpeed), node.build.rest.clockSpeed]
			: node instanceof GeneratorNode ? [node.clockSpeed] : []));
		return clocks.size === 1 ? [...clocks][0] : null;
	}

	/** Already locked at this clock with an automatic machine count means nothing to do. */
	public changes(node: Node, clockSpeed: number): boolean
	{
		if (node instanceof GeneratorNode) {
			return node.clockSpeed !== clockSpeed || !node.locked;
		}
		if (!(node instanceof RecipeNode)) {
			return false;
		}
		const build = node.build;
		return !node.locked || build.rest.machines !== null || build.rest.clockSpeed !== clockSpeed
			|| build.pinned.some(group => group.clockSpeed !== clockSpeed)
			|| (build.manualRest ?? []).some(group => group.clockSpeed !== clockSpeed);
	}

	/** Locked like any other edit by hand, so the next calculation keeps the new clock. */
	public withClock(node: RecipeNode | GeneratorNode, clockSpeed: number): Node
	{
		const clock = Formulas.clampClock(clockSpeed);
		let updated: Node;
		if (node instanceof GeneratorNode) {
			updated = new GeneratorNode(node.id, node.amount * node.clockSpeed / clock, node.generator, node.fuel, clock);
		} else {
			const build: MachineBuild = {
				...node.build,
				pinned: node.build.pinned.map(group => ({...group, clockSpeed: clock})),
				rest: {...node.build.rest, clockSpeed: clock, machines: null},
				...(node.build.manualRest ? {manualRest: node.build.manualRest.map(group => ({...group, clockSpeed: clock}))} : {}),
			};
			updated = this.builder.node(node.id, node.target, build, node.machine, node.recipe);
		}
		updated.x = node.x;
		updated.y = node.y;
		updated.done = node.done;
		updated.locked = true;
		return updated;
	}

}
