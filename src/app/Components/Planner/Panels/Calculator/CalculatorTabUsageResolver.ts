import {Injectable} from '@angular/core';
import {CalculatorTab} from '@src/Components/Planner/Panels/Calculator/CalculatorTab';
import {Data} from '@src/Model/Data/Data';
import {EnabledRecipesResolver} from '@src/Model/Planner/EnabledRecipesResolver';
import {GroupingModeResolver} from '@src/Model/Planner/GroupingModeResolver';
import {OptimisationPresets} from '@src/Model/Planner/OptimisationPresets';
import {Plan} from '@src/Model/Planner/Plan';
import {PlanSettings} from '@src/Model/Planner/PlanSettings';
import {SpecialClasses} from '@src/Model/Planner/SpecialClasses';
import {SettingsManager} from '@src/Model/Settings/SettingsManager';

/** Whether a tab holds anything other than its starting values, so a tab under More can be shown in the main row while the plan uses it. */
@Injectable({providedIn: 'root'})
export class CalculatorTabUsageResolver
{

	public constructor(
		private readonly enabledRecipes: EnabledRecipesResolver,
		private readonly groupingModes: GroupingModeResolver,
		private readonly appSettings: SettingsManager,
	)
	{
	}

	public inUse(tab: CalculatorTab, plan: Plan | null, settings: PlanSettings | null, data: Data | null): boolean
	{
		if (settings === null) {
			return false;
		}
		switch (tab) {
			case 'request':
				return plan !== null && plan.requests.some(request => request.itemClassName !== '');
			case 'input':
				return plan !== null && plan.inputs.some(input => input.itemClassName !== '');
			case 'recipes':
				return data !== null && settings.enabledRecipes !== undefined
					&& !this.sameSet(this.enabledRecipes.resolve(settings, data), this.enabledRecipes.defaultSelection(data));
			case 'machines':
				return (settings.disabledMachines?.length ?? 0) > 0;
			case 'byproducts':
				return (settings.disabledByproducts?.length ?? 0) > 0;
			case 'resources':
				return (settings.disabledResources?.length ?? 0) > 0
					|| settings.resourceArea !== undefined
					|| (settings.resourceWeightMode ?? 'map') !== 'map'
					|| !this.limitsAreMapTotals(settings.resourceLimits, data);
			case 'power':
				return (settings.producePowerForFactory ?? false)
					|| Object.values(settings.enabledFuels ?? {}).some(fuels => fuels.length > 0)
					|| (settings.geothermalGenerators !== undefined)
					|| (settings.alienPowerAugmenters !== undefined);
			case 'sink':
				return (settings.sinkableItems?.length ?? 0) > 0;
			case 'sloops':
				return (settings.maxSloops ?? 0) > 0;
			case 'overclocking':
				return (settings.defaultClockSpeed ?? 100) !== 100
					|| (settings.recipeClockSpeeds?.length ?? 0) > 0
					|| (settings.machineClockSpeeds?.length ?? 0) > 0
					|| (settings.generatorClockSpeeds?.length ?? 0) > 0
					|| this.groupingModes.resolve(settings) !== this.appSettings.planDefaults().groupingMode;
			case 'optimisation':
				return OptimisationPresets.match(settings) !== 'default';
			default:
				return false;
		}
	}

	private sameSet(a: ReadonlySet<string>, b: ReadonlySet<string>): boolean
	{
		return a.size === b.size && [...a].every(entry => b.has(entry));
	}

	private limitsAreMapTotals(limits: Record<string, number> | undefined, data: Data | null): boolean
	{
		const world = data?.worldLimits ?? null;
		if (world === null) {
			return limits === undefined;
		}
		const expected = Object.entries(world).filter(([className]) => className !== SpecialClasses.WaterItem);
		const actual = Object.entries(limits ?? {});
		return actual.length === expected.length && expected.every(([className, value]) => limits?.[className] === value);
	}

}
