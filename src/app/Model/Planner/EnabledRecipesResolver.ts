import {Injectable} from '@angular/core';
import {Data} from '@src/Model/Data/Data';
import {Recipe} from '@src/Model/Data/Entities/Recipe';
import {PlanSettings} from '@src/Model/Planner/PlanSettings';
import {ResourceConversionRecipeResolver} from '@src/Model/Planner/ResourceConversionRecipeResolver';
import {SettingsDefaults} from '@src/Model/Settings/SettingsDefaults';

@Injectable({providedIn: 'root'})
export class EnabledRecipesResolver
{

	public constructor(
		private readonly conversions: ResourceConversionRecipeResolver,
	)
	{
	}

	public resolve(settings: PlanSettings, data: Data): Set<string>
	{
		if (settings.enabledRecipes !== undefined) {
			return new Set(settings.enabledRecipes);
		}
		return this.defaultSelection(data);
	}

	public isDisabledByMachine(recipe: Recipe, settings: PlanSettings): boolean
	{
		if (!settings.disabledMachines || settings.disabledMachines.length === 0) {
			return false;
		}
		const disabled = new Set(settings.disabledMachines);
		const machines = recipe.producedIn;
		return machines.length > 0 && machines.every(building => disabled.has(building.className));
	}

	/** What a plan that stores no recipe selection uses: the same for everyone, never the viewer's own plan defaults. */
	public defaultSelection(data: Data): Set<string>
	{
		const defaults = SettingsDefaults.SETTINGS.planDefaults;
		return this.selection(data, defaults.alternateRecipes, defaults.conversionRecipes);
	}

	public selection(data: Data, alternateRecipes: boolean, conversionRecipes: boolean): Set<string>
	{
		const selection = new Set(data.getRecipesForMachines()
			.filter(recipe => alternateRecipes || !recipe.alternate)
			.map(recipe => recipe.className));
		if (!conversionRecipes) {
			this.conversions.resolve(data).forEach(recipe => selection.delete(recipe.className));
		}
		return selection;
	}

}
