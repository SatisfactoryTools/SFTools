import {Injectable} from '@angular/core';
import {Data} from '@src/Model/Data/Data';
import {VersionManager} from '@src/Model/Data/VersionManager';
import {RateFormatter} from '@src/Model/RateFormatter';
import {EnabledRecipesResolver} from '@src/Model/Planner/EnabledRecipesResolver';
import {PlanHistoryState} from '@src/Model/Planner/History/PlanHistoryState';
import {PlanSettings} from '@src/Model/Planner/PlanSettings';
import {ProductionRequest} from '@src/Model/Planner/ProductionRequest';
import {SpecialClasses} from '@src/Model/Planner/SpecialClasses';

/** Short, human names for one history step, e.g. "Iron Plate 120 → 60/min and 2 more changes". */
@Injectable({providedIn: 'root'})
export class PlanChangeDescriber
{

	private static readonly SETTINGS_GROUPS: {label: string; keys: (keyof PlanSettings)[]}[] = [
		{label: 'the Resources settings', keys: ['resourceWeightMode', 'resourceWeights']},
		{label: 'the Byproducts settings', keys: ['disabledByproducts']},
		{label: 'the Power settings', keys: ['geothermalGenerators', 'alienPowerAugmenters', 'producePowerForFactory', 'excessPowerPercent']},
		{label: 'the Sink settings', keys: ['sinkableItems']},
		{label: 'the Sloops settings', keys: ['maxSloops', 'sloopAccuracy']},
		{label: 'the Overclocking settings', keys: ['defaultClockSpeed', 'recipeClockSpeeds', 'machineClockSpeeds', 'generatorClockSpeeds']},
		{label: 'the Optimisation settings', keys: ['optimisation']},
		{label: 'the plan layout', keys: ['graph', 'defaultGroupingMode']},
		{label: 'the map settings', keys: ['resourceArea', 'mapConveyors', 'factorySite', 'factorySpot']},
		{label: 'which settings come from the parent plan', keys: ['parentGroups']},
	];

	public constructor(
		private readonly versionManager: VersionManager,
		private readonly enabledRecipes: EnabledRecipesResolver,
		private readonly rateFormatter: RateFormatter,
	)
	{
	}

	public describe(before: PlanHistoryState, after: PlanHistoryState, notes: readonly string[], calculated: boolean): string
	{
		const changes = notes.length > 0 ? [...notes] : this.changes(before, after, calculated);
		if (changes.length === 0) {
			return 'Change';
		}
		if (changes.length === 1) {
			return changes[0];
		}
		const more = changes.length - 1;
		return `${changes[0]} and ${more} more ${more === 1 ? 'change' : 'changes'}`;
	}

	private changes(before: PlanHistoryState, after: PlanHistoryState, calculated: boolean): string[]
	{
		const data = this.versionManager.activeVersionData();
		const changes = [
			...this.requestChanges(before.requests, after.requests, data),
			...this.inputChanges(before, after, data),
			...this.settingsChanges(before.settings, after.settings, data),
		];
		if (changes.length > 0) {
			return changes;
		}
		return this.graphChanges(before, after, calculated, data);
	}

	private requestChanges(before: ProductionRequest[], after: ProductionRequest[], data: Data | null): string[]
	{
		const changes: string[] = [];
		const valid = (requests: ProductionRequest[]): ProductionRequest[] => requests.filter(request => request.itemClassName !== '');
		const old = new Map(valid(before).map(request => [request.itemClassName, request]));
		const current = new Map(valid(after).map(request => [request.itemClassName, request]));
		current.forEach((request, className) => {
			const previous = old.get(className);
			const name = this.itemName(className, data);
			if (!previous) {
				changes.push(`Added ${name} to the request`);
			} else if ((previous.mode ?? 'rate') !== (request.mode ?? 'rate')) {
				changes.push(request.mode === 'maximise' ? `${name}: as much as possible` : `${name}: ${this.requestRate(request, data)}`);
			} else if ((request.mode ?? 'rate') === 'rate' && previous.ratePerMinute !== request.ratePerMinute) {
				changes.push(`${name} ${this.rateFormatter.amount(this.shownRate(previous))} → ${this.requestRate(request, data)}`);
			}
		});
		old.forEach((_, className) => {
			if (!current.has(className)) {
				changes.push(`Removed ${this.itemName(className, data)} from the request`);
			}
		});
		return changes;
	}

	private inputChanges(before: PlanHistoryState, after: PlanHistoryState, data: Data | null): string[]
	{
		const changes: string[] = [];
		const old = new Map(before.inputs.filter(input => input.itemClassName !== '').map(input => [input.itemClassName, input]));
		const current = new Map(after.inputs.filter(input => input.itemClassName !== '').map(input => [input.itemClassName, input]));
		current.forEach((input, className) => {
			const previous = old.get(className);
			const item = data?.searchItemByClassName(className) ?? null;
			const name = item?.name ?? className;
			if (!previous) {
				changes.push(`Added input ${name}`);
			} else if (previous.amount !== input.amount || (previous.infinite ?? false) !== (input.infinite ?? false)) {
				const from = previous.infinite ? 'unlimited' : this.rateFormatter.amount(previous.amount);
				const to = input.infinite ? 'unlimited' : this.rateFormatter.rate(input.amount, item);
				changes.push(`Input ${name} ${from} → ${to}`);
			} else if (previous.weight !== input.weight) {
				changes.push(`Changed the weight of input ${name}`);
			}
		});
		old.forEach((_, className) => {
			if (!current.has(className)) {
				changes.push(`Removed input ${this.itemName(className, data)}`);
			}
		});
		return changes;
	}

	private settingsChanges(before: PlanSettings, after: PlanSettings, data: Data | null): string[]
	{
		const changes: string[] = [];
		if (before.calculationMode !== after.calculationMode) {
			changes.push(after.calculationMode === 'automatic' ? 'Turned on automatic calculation' : 'Turned off automatic calculation');
		}
		if (data !== null && JSON.stringify(before.enabledRecipes) !== JSON.stringify(after.enabledRecipes)) {
			const old = this.enabledRecipes.resolve(before, data);
			const current = this.enabledRecipes.resolve(after, data);
			changes.push(...this.toggled([...old].filter(c => !current.has(c)), [...current].filter(c => !old.has(c)), 'recipe',
				className => data.searchRecipeByClassName(className)?.name ?? className));
		}
		if (JSON.stringify(before.disabledMachines) !== JSON.stringify(after.disabledMachines)) {
			const old = new Set(before.disabledMachines ?? []);
			const current = new Set(after.disabledMachines ?? []);
			changes.push(...this.toggled([...current].filter(c => !old.has(c)), [...old].filter(c => !current.has(c)), 'machine',
				className => data?.searchBuildingByClassName(className)?.name ?? className));
		}
		if (JSON.stringify(before.disabledResources) !== JSON.stringify(after.disabledResources)) {
			const old = new Set(before.disabledResources ?? []);
			const current = new Set(after.disabledResources ?? []);
			changes.push(...this.toggled([...current].filter(c => !old.has(c)), [...old].filter(c => !current.has(c)), 'resource',
				className => this.itemName(className, data)));
		}
		const oldLimits = before.resourceLimits ?? {};
		const limits = after.resourceLimits ?? {};
		new Set([...Object.keys(oldLimits), ...Object.keys(limits)]).forEach(className => {
			if (oldLimits[className] === limits[className]) {
				return;
			}
			const item = data?.searchItemByClassName(className) ?? null;
			const from = oldLimits[className] === undefined ? 'no limit' : this.rateFormatter.amount(oldLimits[className]);
			const to = limits[className] === undefined ? 'no limit' : this.rateFormatter.rate(limits[className], item);
			changes.push(`${item?.name ?? className} limit ${from} → ${to}`);
		});
		if (JSON.stringify(before.enabledFuels) !== JSON.stringify(after.enabledFuels)) {
			const pairs = (settings: PlanSettings): Set<string> => new Set(Object.entries(settings.enabledFuels ?? {})
				.flatMap(([generator, fuels]) => fuels.map(fuel => `${generator}|${fuel}`)));
			const old = pairs(before);
			const current = pairs(after);
			const fuelName = (pair: string): string => this.itemName(pair.split('|')[1], data);
			changes.push(...this.toggled([...old].filter(pair => !current.has(pair)), [...current].filter(pair => !old.has(pair)), 'fuel', fuelName));
		}
		PlanChangeDescriber.SETTINGS_GROUPS.forEach(group => {
			if (group.keys.some(key => JSON.stringify(before[key]) !== JSON.stringify(after[key]))) {
				changes.push(`Changed ${group.label}`);
			}
		});
		return changes;
	}

	private toggled(off: string[], on: string[], noun: string, name: (className: string) => string): string[]
	{
		const describe = (classNames: string[], verb: string): string => classNames.length === 1
			? `${verb} '${name(classNames[0])}'`
			: `${verb} ${classNames.length} ${noun}s`;
		return [
			...(off.length > 0 ? [describe(off, 'Turned off')] : []),
			...(on.length > 0 ? [describe(on, 'Turned on')] : []),
		];
	}

	private graphChanges(before: PlanHistoryState, after: PlanHistoryState, calculated: boolean, data: Data | null): string[]
	{
		if (calculated) {
			return ['Calculated'];
		}
		type RawNode = Record<string, unknown> & {id: string};
		const nodesOf = (state: PlanHistoryState): Map<string, RawNode> =>
			new Map(((state.graph?.nodes ?? []) as unknown as RawNode[]).map(node => [node.id, node]));
		const old = nodesOf(before);
		const current = nodesOf(after);
		const added = [...current.keys()].filter(id => !old.has(id));
		const removed = [...old.keys()].filter(id => !current.has(id));
		const changed = [...current.entries()].filter(([id, node]) => old.has(id) && this.nodeKey(node) !== this.nodeKey(old.get(id)!));
		const changes: string[] = [];
		if (added.length > 0) {
			changes.push(added.length === 1 ? `Added ${this.nodeName(current.get(added[0])!, data)}` : `Added ${added.length} nodes`);
		}
		if (removed.length > 0) {
			changes.push(removed.length === 1 ? `Deleted ${this.nodeName(old.get(removed[0])!, data)}` : `Deleted ${removed.length} nodes`);
		}
		if (changed.length > 0) {
			const flagOnly = (flag: string): boolean => changed.every(([id, node]) =>
				this.nodeKey({...node, [flag]: undefined}) === this.nodeKey({...old.get(id)!, [flag]: undefined}));
			const count = changed.length === 1 ? this.nodeName(changed[0][1], data) : `${changed.length} nodes`;
			if (flagOnly('locked')) {
				changes.push(`${changed[0][1]['locked'] ? 'Locked' : 'Unlocked'} ${count}`);
			} else if (flagOnly('done')) {
				changes.push(`Marked ${count} as ${changed[0][1]['done'] ? 'done' : 'not done'}`);
			} else {
				changes.push(`Changed ${count}`);
			}
		}
		if (changes.length === 0 && JSON.stringify(before.graph?.edges) !== JSON.stringify(after.graph?.edges)) {
			changes.push('Changed connections');
		}
		return changes.length > 0 ? changes : ['Changed the graph'];
	}

	private nodeKey(node: Record<string, unknown>): string
	{
		return JSON.stringify({...node, x: undefined, y: undefined});
	}

	private nodeName(node: Record<string, unknown>, data: Data | null): string
	{
		const recipe = typeof node['recipeClassName'] === 'string' ? data?.searchRecipeByClassName(node['recipeClassName'])?.name : undefined;
		if (recipe !== undefined) {
			return recipe;
		}
		const itemClassName = node['itemClassName'] ?? node['item'];
		if (typeof itemClassName === 'string') {
			return this.itemName(itemClassName, data);
		}
		return typeof node['name'] === 'string' ? node['name'] : 'a node';
	}

	private requestRate(request: ProductionRequest, data: Data | null): string
	{
		if (request.itemClassName === SpecialClasses.PowerTarget) {
			return this.rateFormatter.power(request.ratePerMinute);
		}
		if (request.itemClassName === SpecialClasses.SinkPointsTarget) {
			return `${this.rateFormatter.amount(request.ratePerMinute)} points/min`;
		}
		return this.rateFormatter.rate(request.ratePerMinute, data?.searchItemByClassName(request.itemClassName) ?? null);
	}

	private shownRate(request: ProductionRequest): number
	{
		return request.ratePerMinute;
	}

	private itemName(className: string, data: Data | null): string
	{
		if (className === SpecialClasses.PowerTarget) {
			return 'Power';
		}
		if (className === SpecialClasses.SinkPointsTarget) {
			return 'Sink points';
		}
		return data?.searchItemByClassName(className)?.name ?? className;
	}

}
