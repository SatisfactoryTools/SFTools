import {Injectable} from '@angular/core';
import {Data} from '@src/Model/Data/Data';
import {EnabledRecipesResolver} from '@src/Model/Planner/EnabledRecipesResolver';
import {GraphLayoutSettings} from '@src/Model/Planner/GraphLayoutSettings';
import {PlanSettings} from '@src/Model/Planner/PlanSettings';
import {PlanDefaultsSettings} from '@src/Model/Settings/PlanDefaultsSettings';
import {SettingsDefaults} from '@src/Model/Settings/SettingsDefaults';
import {SettingsManager} from '@src/Model/Settings/SettingsManager';

/**
 * Copies the user's plan defaults into a plan's own settings. Only values the settings leave out and that differ from
 * the built-in defaults are written: a missing value already resolves to the built-in one, and a full recipe list in
 * every plan would only grow the plans.
 */
@Injectable({providedIn: 'root'})
export class PlanDefaultsSeeder
{

	public constructor(
		private readonly settings: SettingsManager,
		private readonly enabledRecipes: EnabledRecipesResolver,
	)
	{
	}

	/** Recipes are left out without game data; seed again once it is there. */
	public seed(settings: PlanSettings, data: Data | null): PlanSettings
	{
		const defaults = this.settings.planDefaults();
		const builtIn = SettingsDefaults.SETTINGS.planDefaults;
		let seeded = settings;
		if (seeded.enabledRecipes === undefined && data !== null && this.recipesDiffer(defaults, builtIn)) {
			seeded = {...seeded, enabledRecipes: [...this.enabledRecipes.selection(data, defaults.alternateRecipes, defaults.conversionRecipes)]};
		}
		const graph = this.seedGraph(seeded.graph, defaults, builtIn);
		if (graph !== seeded.graph) {
			seeded = {...seeded, graph};
		}
		if (seeded.defaultGroupingMode === undefined && defaults.groupingMode !== builtIn.groupingMode) {
			seeded = {...seeded, defaultGroupingMode: defaults.groupingMode};
		}
		return seeded;
	}

	private recipesDiffer(defaults: PlanDefaultsSettings, builtIn: PlanDefaultsSettings): boolean
	{
		return defaults.alternateRecipes !== builtIn.alternateRecipes || defaults.conversionRecipes !== builtIn.conversionRecipes;
	}

	private seedGraph(graph: Partial<GraphLayoutSettings> | undefined, defaults: PlanDefaultsSettings, builtIn: PlanDefaultsSettings): GraphLayoutSettings | undefined
	{
		const fromDefaults: Omit<GraphLayoutSettings, 'machineColors'> = {
			direction: defaults.graphDirection,
			edgeShape: defaults.graphEdgeShape,
			nodeSpacing: defaults.graphNodeSpacing,
			layerSpacing: defaults.graphLayerSpacing,
		};
		const fromBuiltIn: Omit<GraphLayoutSettings, 'machineColors'> = {
			direction: builtIn.graphDirection,
			edgeShape: builtIn.graphEdgeShape,
			nodeSpacing: builtIn.graphNodeSpacing,
			layerSpacing: builtIn.graphLayerSpacing,
		};
		const keys = Object.keys(fromDefaults) as (keyof typeof fromDefaults)[];
		if (!keys.some(key => graph?.[key] === undefined && fromDefaults[key] !== fromBuiltIn[key])) {
			return graph as GraphLayoutSettings | undefined;
		}
		return {...fromDefaults, machineColors: {}, ...graph} as GraphLayoutSettings;
	}

}
