import {Building} from '@src/Model/Data/Entities/Building';
import {ItemAmount} from '@src/Model/Data/Entities/Parts/ItemAmount';
import {Recipe} from '@src/Model/Data/Entities/Recipe';

/** One recipe of the Compare table, everything per 1 item of the compared item. */
export interface CodexCompareRow
{
	recipe: Recipe;
	inputs: ItemAmount[];
	byproducts: ItemAmount[];
	machine: Building;
	/** Machines at 100% for 10 items per minute. */
	machines: number;
	/** MW for 10 items per minute; averaged for machines whose draw varies. */
	power: number;
	powerVaries: boolean;
}
