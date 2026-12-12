import {Component, OnDestroy, ChangeDetectionStrategy, computed} from '@angular/core';
import {toObservable} from '@angular/core/rxjs-interop';
import {Subscription} from 'rxjs';
import {InfoNoteComponent} from '@src/Components/Common/InfoNoteComponent';
import {ClockOverrideCardComponent} from '@src/Components/Planner/Panels/Calculator/Tabs/Overclocking/ClockOverrideCardComponent';
import {ClockOverrideKind} from '@src/Components/Planner/Panels/Calculator/Tabs/Overclocking/ClockOverrideKind';
import {ClockOverrideRow} from '@src/Components/Planner/Panels/Calculator/Tabs/Overclocking/ClockOverrideRow';
import {ClockSpeedInputComponent} from '@src/Components/Planner/Panels/Calculator/Tabs/Overclocking/ClockSpeedInputComponent';
import {ItemPickerOption} from '@src/Components/Common/ItemPickerOption';
import {FormsModule} from '@angular/forms';
import {Formulas} from '@src/Model/Planner/Formulas';
import {GroupingMode} from '@src/Model/Planner/GroupingMode';
import {GroupingModeResolver} from '@src/Model/Planner/GroupingModeResolver';
import {PlanManager} from '@src/Model/Planner/PlanManager';
import {VersionManager} from '@src/Model/Data/VersionManager';

@Component({
	selector: 'calculator-overclocking-tab',
	templateUrl: './CalculatorOverclockingTabComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [ClockOverrideCardComponent, ClockSpeedInputComponent, FormsModule, InfoNoteComponent],
})
export class CalculatorOverclockingTabComponent implements OnDestroy
{

	public readonly kinds = ClockOverrideKind;

	public rows: ClockOverrideRow[] = [];

	public machineRows: ClockOverrideRow[] = [];

	public generatorRows: ClockOverrideRow[] = [];

	private loadedOwnerId: string | null = null;
	private readonly subscription = new Subscription();

	private readonly ownerId = computed(() =>
		this.planManager.activePlan()?.id ?? this.planManager.activeFolder()?.id ?? null);

	public constructor(
		private readonly planManager: PlanManager,
		private readonly versionManager: VersionManager,
		private readonly groupingModes: GroupingModeResolver,
	)
	{
		this.loadedOwnerId = this.ownerId();
		this.loadRows();

		this.subscription.add(
			toObservable(this.ownerId).subscribe(ownerId => {
				if (ownerId === this.loadedOwnerId) return;
				this.loadedOwnerId = ownerId;
				this.loadRows();
			}),
		);
	}

	private loadRows(): void
	{
		const settings = this.planManager.activeSettings();
		this.rows = ClockOverrideKind.recipe.rowsOf(settings);
		this.machineRows = ClockOverrideKind.machine.rowsOf(settings);
		this.generatorRows = ClockOverrideKind.generator.rowsOf(settings);
	}

	public get defaultClockSpeed(): number
	{
		return this.planManager.activeSettings()?.defaultClockSpeed ?? 100;
	}

	public setDefaultClockSpeed(value: number): void
	{
		if (!isFinite(value)) return;
		const clock = Formulas.clampClock(value);
		this.planManager.patchActiveSettings({defaultClockSpeed: clock === 100 ? undefined : clock});
	}

	public get groupingMode(): GroupingMode
	{
		return this.groupingModes.resolve(this.planManager.activeSettings());
	}

	public setGroupingMode(mode: GroupingMode): void
	{
		this.planManager.patchActiveSettings({defaultGroupingMode: mode});
	}

	public get recipeOptions(): ItemPickerOption[]
	{
		const data = this.versionManager.activeVersionData();
		if (!data) return [];
		return data.getRecipesForMachines()
			.sort((a, b) => a.name.localeCompare(b.name))
			.map(recipe => ({
				value: recipe.className,
				label: recipe.name,
				iconHash: recipe.products[0]?.item.icon ?? null,
			}));
	}

	public get machineOptions(): ItemPickerOption[]
	{
		const data = this.versionManager.activeVersionData();
		if (!data) return [];
		return data.getProductionMachines()
			.filter(machine => machine.canOverclock)
			.map(machine => ({
				value: machine.className,
				label: machine.name,
				iconHash: machine.icon,
			}));
	}

	public get generatorOptions(): ItemPickerOption[]
	{
		const data = this.versionManager.activeVersionData();
		if (!data) return [];
		return data.getPowerGenerators()
			.filter(generator => generator.canOverclock)
			.sort((a, b) => a.name.localeCompare(b.name))
			.map(generator => ({
				value: generator.className,
				label: generator.name,
				iconHash: generator.icon,
			}));
	}

	public save(kind: ClockOverrideKind, rows: ClockOverrideRow[]): void
	{
		this.planManager.patchActiveSettings(kind.patch(rows));
	}

	public ngOnDestroy(): void
	{
		this.subscription.unsubscribe();
	}

}
