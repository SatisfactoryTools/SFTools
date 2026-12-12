import {Injectable} from '@angular/core';
import {CalculationFix} from '@src/Components/Planner/Failure/CalculationFix';
import {PanelLayoutService} from '@src/Components/Planner/Panel/PanelLayoutService';
import {CalculatorTab} from '@src/Components/Planner/Panels/Calculator/CalculatorTab';
import {CalculatorTabDefinitions} from '@src/Components/Planner/Panels/Calculator/CalculatorTabDefinitions';
import {CalculatorTabStateService} from '@src/Components/Planner/Panels/Calculator/CalculatorTabStateService';
import {VersionManager} from '@src/Model/Data/VersionManager';
import {CalculationProblem} from '@src/Model/Planner/Failure/CalculationProblem';
import {PlanManager} from '@src/Model/Planner/PlanManager';
import {SettingsGroup} from '@src/Model/Planner/SettingsGroup';
import {SettingsGroups} from '@src/Model/Planner/SettingsGroups';
import {RateFormatter} from '@src/Model/RateFormatter';

/** The buttons under a failed calculation. Each one is a normal settings change, so it is undoable like any other. */
@Injectable()
export class CalculationFixService
{

	private static readonly COAL = 'Desc_Coal_C';

	public constructor(
		private readonly planManager: PlanManager,
		private readonly versionManager: VersionManager,
		private readonly panelLayout: PanelLayoutService,
		private readonly calculatorTabs: CalculatorTabStateService,
		private readonly rateFormatter: RateFormatter,
	)
	{
	}

	public fixesFor(problem: CalculationProblem): CalculationFix[]
	{
		switch (problem.kind) {
			case 'resource-short':
				return this.editable('resources') ? this.resourceFixes(problem) : [];
			case 'resource-off':
				return this.editable('resources') && problem.itemClassName !== undefined
					? [{label: 'Turn on', run: () => this.turnOnResource(problem.itemClassName!)}]
					: [];
			case 'fuels':
				return this.editable('power') ? this.fuelFixes() : [];
			case 'sink':
				return this.editable('sink') ? [{label: 'Allow all items in the sink', run: () => this.allowAllSinkItems()}] : [];
			case 'fuel-byproduct':
				return [...(this.editable('power') ? this.fuelByproductFixes(problem) : []), ...this.inputFixes(problem)];
			default:
				return [];
		}
	}

	public tabFix(tab: CalculatorTab): CalculationFix
	{
		return {label: `Open ${CalculatorTabDefinitions.labelOf(tab)}`, run: () => this.openTab(tab)};
	}

	public openTab(tab: CalculatorTab): void
	{
		this.panelLayout.focusPanel('calculator');
		this.calculatorTabs.setActiveTab(tab);
	}

	/** A group fixed by the folder or taken from the parent plan cannot be changed here. */
	private editable(group: SettingsGroup): boolean
	{
		const plan = this.planManager.activePlan();
		if (plan === null || this.planManager.activePlanReadOnly()) {
			return false;
		}
		return !this.planManager.fixedGroupsOf(plan).includes(group) && !SettingsGroups.parentGroupsOf(plan).includes(group);
	}

	private resourceFixes(problem: CalculationProblem): CalculationFix[]
	{
		const className = problem.itemClassName;
		if (className === undefined || problem.needed === undefined) {
			return [];
		}
		const raised = Math.ceil(problem.needed - 1e-6);
		return [
			{label: `Raise to ${this.rateFormatter.amount(raised)}`, run: () => this.setLimit(className, raised)},
			{label: 'Make unlimited', run: () => this.setLimit(className, undefined)},
		];
	}

	private setLimit(className: string, limit: number | undefined): void
	{
		const limits = {...(this.planManager.activeSettings()?.resourceLimits ?? {})};
		if (limit === undefined) {
			delete limits[className];
		} else {
			limits[className] = limit;
		}
		this.planManager.patchActiveSettings({resourceLimits: limits});
	}

	private turnOnResource(className: string): void
	{
		const disabled = (this.planManager.activeSettings()?.disabledResources ?? []).filter(candidate => candidate !== className);
		this.planManager.patchActiveSettings({disabledResources: disabled.length > 0 ? disabled : undefined});
	}

	private fuelFixes(): CalculationFix[]
	{
		const generators = this.versionManager.activeVersionData()?.getPowerGenerators() ?? [];
		const fixes: CalculationFix[] = [{
			label: 'Turn on all fuels',
			run: () => this.planManager.patchActiveSettings({
				enabledFuels: Object.fromEntries(generators
					.filter(generator => generator.fuel.length > 0)
					.map(generator => [generator.className, generator.fuel.map(fuel => fuel.item.className).sort()])),
			}),
		}];
		const coal = generators.find(generator => generator.fuel.some(fuel => fuel.item.className === CalculationFixService.COAL));
		if (coal !== undefined) {
			fixes.push({label: 'Coal only', run: () => this.planManager.patchActiveSettings({enabledFuels: {[coal.className]: [CalculationFixService.COAL]}})});
		}
		return fixes;
	}

	private fuelByproductFixes(problem: CalculationProblem): CalculationFix[]
	{
		const fuels = problem.fuels ?? (problem.generatorClassName !== undefined && problem.fuelItemClassName !== undefined
			? [{generatorClassName: problem.generatorClassName, fuelItemClassName: problem.fuelItemClassName}]
			: []);
		if (fuels.length === 0) {
			return [];
		}
		const names = [...new Set(fuels.map(fuel => this.versionManager.activeItem(fuel.fuelItemClassName)?.name ?? fuel.fuelItemClassName))];
		const list = names.length === 1 ? names[0] : names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];
		return [{
			label: `Turn on ${list}`,
			run: () => {
				const enabled = {...(this.planManager.activeSettings()?.enabledFuels ?? {})};
				fuels.forEach(fuel => {
					enabled[fuel.generatorClassName] = [...new Set([...(enabled[fuel.generatorClassName] ?? []), fuel.fuelItemClassName])].sort();
				});
				this.planManager.patchActiveSettings({enabledFuels: enabled});
			},
		}];
	}

	private inputFixes(problem: CalculationProblem): CalculationFix[]
	{
		const plan = this.planManager.activePlan();
		const className = problem.itemClassName;
		if (plan === null || this.planManager.activePlanReadOnly() || className === undefined) {
			return [];
		}
		const name = this.versionManager.activeItem(className)?.name ?? className;
		return [{
			label: `Add ${name} as an input`,
			run: () => this.planManager.setInputs(plan.id, [
				...plan.inputs.filter(input => input.itemClassName !== className && input.itemClassName !== ''),
				// Unlimited, because how much the chain needs is not known before it calculates.
				{itemClassName: className, amount: 10, weight: 1, infinite: true},
			]),
		}];
	}

	private allowAllSinkItems(): void
	{
		const items = (this.versionManager.activeVersionData()?.items ?? []).filter(item => item.isSinkable());
		this.planManager.patchActiveSettings({sinkableItems: items.map(item => item.className).sort()});
	}

}
