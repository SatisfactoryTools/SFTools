import {Building} from '@src/Model/Data/Entities/Building';
import {Recipe} from '@src/Model/Data/Entities/Recipe';
import {GeneratorFuelOption} from '@src/Model/Planner/Solver/Request/GeneratorFuelOption';
import {Node} from '@src/Model/Planner/Solver/Response/Node';

export class LpVariables
{

	public static recipe(recipe: Recipe, machine: Building, clockSpeed: number, sloops: number): string
	{
		return recipe.className + '@' + machine.className + '%' + clockSpeed + '#' + sloops;
	}

	public static generator(option: GeneratorFuelOption): string
	{
		return option.fuel.item.className + '@Gen%' + option.generator.className + '#' + option.clockSpeed;
	}

	/** LP names cannot contain hyphens, so the node's UUID is compacted. */
	public static locked(node: Node): string
	{
		return 'locked_' + LpVariables.compactId(node.id);
	}

	public static block(nodeId: string): string
	{
		return 'block_' + LpVariables.compactId(nodeId);
	}

	private static compactId(id: string): string
	{
		return id.replace(/-/g, '');
	}

}
