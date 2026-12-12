import {PlanSettings} from '@src/Model/Planner/PlanSettings';
import {SettingsGroup} from '@src/Model/Planner/SettingsGroup';
import {Folder} from '@src/Model/Planner/Folder';

/** Calculation mode, graph layout and the default grouping mode belong to no group: they stay per plan even under a folder that fixes everything else. */
export class SettingsGroups
{

	public static readonly all: readonly SettingsGroup[] = [
		'recipes', 'machines', 'byproducts', 'resources', 'power', 'sink', 'sloops', 'overclocking', 'optimisation',
	];

	private static readonly keys: Record<SettingsGroup, readonly (keyof PlanSettings)[]> = {
		recipes: ['enabledRecipes'],
		machines: ['disabledMachines'],
		byproducts: ['disabledByproducts'],
		resources: ['resourceLimits', 'disabledResources', 'resourceWeightMode', 'resourceWeights', 'resourceArea', 'mapConveyors'],
		power: ['enabledFuels', 'producePowerForFactory', 'excessPowerPercent', 'geothermalGenerators', 'alienPowerAugmenters'],
		sink: ['sinkableItems'],
		sloops: ['maxSloops', 'sloopAccuracy'],
		overclocking: ['defaultClockSpeed', 'recipeClockSpeeds', 'machineClockSpeeds', 'generatorClockSpeeds'],
		optimisation: ['optimisation'],
	};

	private static readonly labels: Record<SettingsGroup, string> = {
		recipes: 'Recipes',
		machines: 'Machines',
		byproducts: 'Byproducts',
		resources: 'Resources',
		power: 'Generators',
		sink: 'Sink',
		sloops: 'Sloops',
		overclocking: 'Overclocking',
		optimisation: 'Optimisation',
	};

	/**
	 * Subplans saved before parent groups existed share the parent's raw resources only. Their sloops stay their own:
	 * their parents never had a budget for them, so sharing would take the sloops they already use away.
	 */
	public static readonly legacyParentGroups: readonly SettingsGroup[] = ['resources'];

	private static readonly ownBuildKeys: readonly (keyof PlanSettings)[] = ['geothermalGenerators', 'alienPowerAugmenters'];

	public static parentGroupsOf(plan: {parentPlanId: string | null; settings: PlanSettings}): readonly SettingsGroup[]
	{
		if (plan.parentPlanId === null) {
			return [];
		}
		return plan.settings.parentGroups ?? SettingsGroups.legacyParentGroups;
	}

	public static labelOf(group: SettingsGroup): string
	{
		return SettingsGroups.labels[group];
	}

	public static apply(target: PlanSettings, source: PlanSettings, groups: readonly SettingsGroup[]): PlanSettings
	{
		return SettingsGroups.copy(target, source, SettingsGroups.keysOf(groups));
	}

	public static differ(a: PlanSettings, b: PlanSettings, groups: readonly SettingsGroup[]): boolean
	{
		return SettingsGroups.differs(a, b, SettingsGroups.keysOf(groups));
	}

	/** Like apply, but a subplan never takes the parent's geysers and augmenters: copying them would build them twice. */
	public static applyFromParent(target: PlanSettings, parent: PlanSettings, groups: readonly SettingsGroup[]): PlanSettings
	{
		return SettingsGroups.copy(target, parent, SettingsGroups.parentKeys(groups));
	}

	public static differFromParent(child: PlanSettings, parent: PlanSettings, groups: readonly SettingsGroup[]): boolean
	{
		return SettingsGroups.differs(child, parent, SettingsGroups.parentKeys(groups));
	}

	public static fixedSummaryOf(folder: Pick<Folder, 'fixedGroups' | 'resourcePool'>): string | null
	{
		if (folder.fixedGroups.length === 0) {
			return null;
		}
		const labels = folder.fixedGroups.map(group => group === 'resources' && folder.resourcePool ? 'Resources (shared pool)' : SettingsGroups.labelOf(group));
		return `Set by this folder for every plan inside: ${labels.join(', ')}.`;
	}

	private static copy(target: PlanSettings, source: PlanSettings, keys: readonly (keyof PlanSettings)[]): PlanSettings
	{
		const result: Record<string, unknown> = {...target};
		keys.forEach(key => {
			const value = source[key];
			if (value === undefined) {
				delete result[key];
			} else {
				result[key] = structuredClone(value);
			}
		});
		return result as unknown as PlanSettings;
	}

	private static differs(a: PlanSettings, b: PlanSettings, keys: readonly (keyof PlanSettings)[]): boolean
	{
		return keys.some(key => JSON.stringify(a[key] ?? null) !== JSON.stringify(b[key] ?? null));
	}

	private static keysOf(groups: readonly SettingsGroup[]): (keyof PlanSettings)[]
	{
		return groups.flatMap(group => SettingsGroups.keys[group]);
	}

	private static parentKeys(groups: readonly SettingsGroup[]): (keyof PlanSettings)[]
	{
		return SettingsGroups.keysOf(groups).filter(key => !SettingsGroups.ownBuildKeys.includes(key));
	}

}
