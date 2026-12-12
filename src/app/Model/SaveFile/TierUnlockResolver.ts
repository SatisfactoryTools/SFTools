import {Injectable} from '@angular/core';
import {SchematicType} from '@src/Model/API/Schema/Data/Parts/SchematicType';
import {Data} from '@src/Model/Data/Data';
import {Schematic} from '@src/Model/Data/Entities/Schematic';
import {SaveSettingsMapper} from '@src/Model/SaveFile/SaveSettingsMapper';

@Injectable({providedIn: 'root'})
export class TierUnlockResolver
{

	private static readonly MAM_BUILDING = 'Desc_Mam_C';

	public constructor(private readonly mapper: SaveSettingsMapper)
	{
	}

	public tiers(data: Data): number[]
	{
		const highest = data.schematics
			.filter(schematic => schematic.type === SchematicType.Milestone)
			.reduce((max, schematic) => Math.max(max, schematic.tier), 0);
		return Array.from({length: highest + 1}, (_, tier) => tier);
	}

	/**
	 * Milestones up to the tier, the HUB upgrades and the starting recipes, plus the background schematics they unlock.
	 * MAM research is not tracked: a MAM recipe counts once the MAM is built, every machine that makes it is unlocked and its ingredients can be made.
	 */
	public unlockedRecipes(tier: number, data: Data): Set<string>
	{
		const unlockedByOthers = this.unlockedByOthers(data);
		const schematics = this.withBackgroundUnlocks(data.schematics.filter(schematic => this.isProgression(schematic, tier, unlockedByOthers)));
		const recipes = this.mapper.recipesOfSchematics(new Set(schematics.map(schematic => schematic.className)), data);
		if (!this.isMamUnlocked(tier, data, recipes)) {
			return recipes;
		}
		const machineRecipes = new Set(data.getRecipesForMachines().map(recipe => recipe.className));
		const unlockedMachines = new Set(data.getProductionMachines()
			.filter(machine => {
				const buildRecipe = data.searchBuildRecipeForBuilding(machine.className);
				return buildRecipe === undefined || recipes.has(buildRecipe.className);
			})
			.map(machine => machine.className));
		const candidates = this.withBackgroundUnlocks(data.schematics.filter(schematic => schematic.type === SchematicType.MAM))
			.flatMap(schematic => schematic.unlock.recipes)
			.filter(recipe => machineRecipes.has(recipe.className))
			.filter(recipe => recipe.producedIn.length > 0 && recipe.producedIn.every(machine => unlockedMachines.has(machine.className)));
		// Repeated until nothing changes: one MAM recipe can make what another one needs.
		const sourceable = this.sourceableItems(data, recipes);
		let added = true;
		while (added) {
			added = false;
			candidates
				.filter(recipe => !recipes.has(recipe.className))
				.filter(recipe => recipe.ingredients.every(({item}) => item === undefined || item === null || sourceable.has(item.className)))
				.forEach(recipe => {
					recipes.add(recipe.className);
					recipe.products.forEach(({item}) => item && sourceable.add(item.className));
					added = true;
				});
		}
		return recipes;
	}

	private sourceableItems(data: Data, recipes: ReadonlySet<string>): Set<string>
	{
		const sourceable = new Set<string>(data.resources);
		data.getRecipesForMachines()
			.filter(recipe => recipes.has(recipe.className))
			.forEach(recipe => recipe.products.forEach(({item}) => item && sourceable.add(item.className)));
		return sourceable;
	}

	private isProgression(schematic: Schematic, tier: number, unlockedByOthers: ReadonlySet<string>): boolean
	{
		switch (schematic.type) {
			case SchematicType.Milestone:
				return schematic.tier <= tier;
			case SchematicType.Tutorial:
				return true;
			case SchematicType.Custom:
				// The starting recipes: a tier 0 schematic no other one unlocks.
				return schematic.tier === 0 && schematic.unlock.recipes.length > 0 && !unlockedByOthers.has(schematic.className);
			default:
				return false;
		}
	}

	private unlockedByOthers(data: Data): Set<string>
	{
		return new Set(data.schematics.flatMap(schematic => schematic.unlock.schematics.map(unlocked => unlocked.className)));
	}

	/** Milestones unlock hidden "background" schematics with part of their recipes (e.g. "Oil Processing 2"). */
	private withBackgroundUnlocks(schematics: Schematic[]): Schematic[]
	{
		const result = new Map(schematics.map(schematic => [schematic.className, schematic]));
		const queue = [...schematics];
		while (queue.length > 0) {
			const schematic = queue.shift()!;
			schematic.unlock.schematics
				.filter(unlocked => unlocked.type === SchematicType.Custom && !result.has(unlocked.className))
				.forEach(unlocked => {
					result.set(unlocked.className, unlocked);
					queue.push(unlocked);
				});
		}
		return [...result.values()];
	}

	/** Versions without the MAM's build recipe get it from tier 1, as in the game. */
	private isMamUnlocked(tier: number, data: Data, recipes: ReadonlySet<string>): boolean
	{
		const buildRecipe = data.searchBuildRecipeForBuilding(TierUnlockResolver.MAM_BUILDING);
		return buildRecipe === undefined ? tier >= 1 : recipes.has(buildRecipe.className);
	}

}
