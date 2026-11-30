import {PlanSettings} from '@src/Model/Planner/PlanSettings';
import {ClockOverrideRow} from '@src/Components/Planner/Panels/Calculator/Tabs/Overclocking/ClockOverrideRow';

export class ClockOverrideKind
{

	public static readonly recipe = new ClockOverrideKind('recipeClockSpeeds', 'recipeClassName');

	public static readonly machine = new ClockOverrideKind('machineClockSpeeds', 'machineClassName');

	public static readonly generator = new ClockOverrideKind('generatorClockSpeeds', 'generatorClassName');

	private constructor(
		private readonly settingsKey: 'recipeClockSpeeds' | 'machineClockSpeeds' | 'generatorClockSpeeds',
		private readonly classNameField: string,
	)
	{
	}

	public static blankRow(): ClockOverrideRow
	{
		return {className: '', clockSpeed: 100};
	}

	public rowsOf(settings: PlanSettings | null): ClockOverrideRow[]
	{
		const overrides = (settings?.[this.settingsKey] ?? []) as unknown as Record<string, unknown>[];
		return overrides.length > 0
			? overrides.map(row => ({className: row[this.classNameField] as string, clockSpeed: row['clockSpeed'] as number}))
			: [ClockOverrideKind.blankRow()];
	}

	public patch(rows: ClockOverrideRow[]): Partial<PlanSettings>
	{
		const overrides = rows
			.filter(row => row.className !== '')
			.map(row => ({[this.classNameField]: row.className, clockSpeed: row.clockSpeed}));
		return {[this.settingsKey]: overrides.length > 0 ? overrides : undefined} as Partial<PlanSettings>;
	}

}
