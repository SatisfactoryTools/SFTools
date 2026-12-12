import {Injectable} from '@angular/core';
import {CalculatorTab} from '@src/Components/Planner/Panels/Calculator/CalculatorTab';
import {CalculatorTabBadge} from '@src/Components/Planner/Panels/Calculator/CalculatorTabBadge';
import {Data} from '@src/Model/Data/Data';
import {EnabledRecipesResolver} from '@src/Model/Planner/EnabledRecipesResolver';
import {Plan} from '@src/Model/Planner/Plan';
import {PlanSettings} from '@src/Model/Planner/PlanSettings';
import {Plural} from '@src/Model/Plural';

@Injectable({providedIn: 'root'})
export class CalculatorTabBadgeResolver
{

	public constructor(private readonly enabledRecipes: EnabledRecipesResolver)
	{
	}

	public badge(tab: CalculatorTab, plan: Plan | null, settings: PlanSettings | null, data: Data | null): CalculatorTabBadge | null
	{
		if (!settings) {
			return null;
		}
		switch (tab) {
			case 'request':
				return plan ? this.count(plan.requests.filter(request => request.itemClassName !== '').length, 'item', 'to make') : null;
			case 'input':
				return plan ? this.count(plan.inputs.filter(input => input.itemClassName !== '').length, 'item', 'you already have') : null;
			case 'recipes': {
				if (!data) return null;
				const enabled = this.enabledRecipes.resolve(settings, data);
				const recipes = data.getRecipesForMachines();
				return this.ratio(recipes.filter(recipe => enabled.has(recipe.className)).length, recipes.length, 'recipes are on');
			}
			case 'machines': {
				if (!data) return null;
				const disabled = new Set(settings.disabledMachines ?? []);
				const machines = data.getProductionMachines();
				return this.ratio(machines.filter(machine => !disabled.has(machine.className)).length, machines.length, 'machines are on');
			}
			case 'byproducts': {
				if (!data) return null;
				const disabled = new Set(settings.disabledByproducts ?? []);
				const items = data.getAutomatableItems();
				return this.ratio(items.filter(item => !disabled.has(item.className)).length, items.length, 'byproducts are allowed');
			}
			case 'resources': {
				if (!data) return null;
				const limits = settings.resourceLimits ?? {};
				const disabled = new Set(settings.disabledResources ?? []);
				const available = data.resources.filter(className =>
					!disabled.has(className) && (limits[className] === undefined || limits[className] > 0));
				return this.ratio(available.length, data.resources.length, 'raw resources can be used');
			}
			case 'power': {
				if (!data) return null;
				const enabled = settings.enabledFuels ?? {};
				let total = 0;
				let on = 0;
				data.getPowerGenerators().forEach(generator => {
					const fuels = enabled[generator.className] ?? [];
					generator.fuel.forEach(fuel => {
						total++;
						if (fuels.includes(fuel.item.className)) on++;
					});
				});
				// "0/17" read like an amount of power.
				return total > 0 && on === 0
					? {text: 'off', description: 'The plan makes no power of its own'}
					: this.ratio(on, total, 'fuels are on');
			}
			case 'sink': {
				if (!data) return null;
				const sinkable = data.items.filter(item => item.isSinkable());
				return this.ratio(settings.sinkableItems?.length ?? 0, sinkable.length, 'items can go to the sink');
			}
			case 'sloops':
				return this.count(settings.maxSloops ?? 0, 'somersloop', 'can be used');
			case 'overclocking': {
				const overrides = (settings.recipeClockSpeeds?.length ?? 0) + (settings.machineClockSpeeds?.length ?? 0);
				const defaultClock = settings.defaultClockSpeed ?? 100;
				return overrides > 0
					? {text: `${defaultClock}% +${overrides}`, description: `Machines run at ${defaultClock}%, ${Plural.count(overrides, 'recipe or machine', 'recipes or machines')} at their own speed`}
					: {text: `${defaultClock}%`, description: `Machines run at ${defaultClock}%`};
			}
			case 'optimisation': {
				const optimisation = settings.optimisation;
				const goals = [
					optimisation?.rawResources ?? true,
					optimisation?.inputs ?? true,
					optimisation?.power ?? true,
					optimisation?.machines ?? false,
				];
				return this.ratio(goals.filter(Boolean).length, goals.length, 'goals are on');
			}
			default:
				return null;
		}
	}

	private count(value: number, noun: string, rest: string): CalculatorTabBadge
	{
		return {text: String(value), description: `${Plural.count(value, noun)} ${rest}`};
	}

	private ratio(part: number, total: number, rest: string): CalculatorTabBadge | null
	{
		return total > 0 ? {text: `${part}/${total}`, description: `${part} of ${total} ${rest}`} : null;
	}

}
