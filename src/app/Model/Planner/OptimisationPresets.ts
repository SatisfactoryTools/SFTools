import {OptimisationDefaults} from '@src/Model/Planner/OptimisationDefaults';
import {OptimisationPreset} from '@src/Model/Planner/OptimisationPreset';
import {OptimisationPresetId} from '@src/Model/Planner/OptimisationPresetId';
import {OptimisationSettings} from '@src/Model/Planner/OptimisationSettings';
import {PlanSettings} from '@src/Model/Planner/PlanSettings';

/** Named sets of the existing goals and weights. Every preset keeps at least one goal on, so none of them can leave the calculation without a goal. */
export class OptimisationPresets
{

	/** Only breaks ties between routes that need the same resources (otherwise the pick is arbitrary, e.g. a needless Packager). */
	private static readonly TIE_BREAK_POWER_WEIGHT = 0.001;

	public static readonly ALL: readonly OptimisationPreset[] = [
		{
			id: 'default',
			label: 'Default',
			description: 'Fewest raw resources, with secondary power optimisation.',
			settings: {rawResources: true, inputs: true, power: true, powerWeight: OptimisationDefaults.powerWeight, machines: false},
		},
		{
			id: 'resources',
			label: 'Fewest resources',
			description: 'Use as little as possible of raw resources and your inputs.',
			settings: {rawResources: true, inputs: true, power: true, powerWeight: OptimisationPresets.TIE_BREAK_POWER_WEIGHT, machines: false},
		},
		{
			id: 'buildings',
			label: 'Fewest buildings',
			description: 'Use as few machines and generators as possible.',
			settings: {
				rawResources: false,
				inputs: false,
				power: false,
				machines: true,
				machinesWeight: OptimisationDefaults.machinesWeight,
				machineCounting: undefined,
				machineWeights: undefined,
			},
		},
		{
			id: 'power',
			label: 'Least power',
			description: 'Use as little power as possible.',
			settings: {rawResources: false, inputs: false, power: true, powerWeight: OptimisationDefaults.powerWeight, machines: false},
		},
	];

	/** Null when the values match no preset: the user set them by hand. Weights of goals that are off don't matter, so they are not compared. */
	public static match(settings: PlanSettings | null | undefined): OptimisationPresetId | null
	{
		const current = OptimisationPresets.effective(settings?.optimisation);
		const mapWeights = OptimisationPresets.usesMapWeights(settings);
		const preset = OptimisationPresets.ALL.find(candidate => {
			const wanted = OptimisationPresets.effective(candidate.settings);
			return current.rawResources === wanted.rawResources
				&& current.inputs === wanted.inputs
				&& current.power === wanted.power
				&& current.machines === wanted.machines
				&& (!current.rawResources || mapWeights)
				&& (!current.power || OptimisationPresets.same(current.powerWeight, wanted.powerWeight))
				&& (!current.machines || (
					OptimisationPresets.same(current.machinesWeight, wanted.machinesWeight)
					&& current.machineCounting === wanted.machineCounting
					&& current.machineWeights === 0
				));
		});
		return preset?.id ?? null;
	}

	public static find(id: OptimisationPresetId): OptimisationPreset
	{
		return OptimisationPresets.ALL.find(preset => preset.id === id) ?? OptimisationPresets.ALL[0];
	}

	/** Presets that price raw resources also put their weights back to the map-based ones. */
	public static apply(id: OptimisationPresetId, settings: PlanSettings): Partial<PlanSettings>
	{
		const preset = OptimisationPresets.find(id);
		const patch: Partial<PlanSettings> = {optimisation: {...settings.optimisation, ...preset.settings}};
		if (preset.settings.rawResources) {
			return {...patch, resourceWeightMode: undefined, resourceWeights: undefined};
		}
		return patch;
	}

	/** Same rule as ResourceWeightResolver.modeOf: a stored override map without a mode means manual. */
	private static usesMapWeights(settings: PlanSettings | null | undefined): boolean
	{
		return (settings?.resourceWeightMode ?? (settings?.resourceWeights ? 'manual' : 'map')) === 'map';
	}

	private static effective(settings: OptimisationSettings | undefined): {
		rawResources: boolean;
		inputs: boolean;
		power: boolean;
		machines: boolean;
		powerWeight: number;
		machinesWeight: number;
		machineCounting: string;
		machineWeights: number;
	}
	{
		return {
			rawResources: settings?.rawResources ?? true,
			inputs: settings?.inputs ?? true,
			power: settings?.power ?? true,
			machines: settings?.machines ?? false,
			powerWeight: settings?.powerWeight ?? OptimisationDefaults.powerWeight,
			machinesWeight: settings?.machinesWeight ?? OptimisationDefaults.machinesWeight,
			machineCounting: settings?.machineCounting ?? 'fractional',
			machineWeights: (settings?.machineWeights ?? []).filter(entry => entry.machineClassName !== '').length,
		};
	}

	private static same(a: number, b: number): boolean
	{
		return Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
	}

}
