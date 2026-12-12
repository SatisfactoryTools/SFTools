import {Component, OnDestroy, ChangeDetectionStrategy, Signal, computed, signal} from '@angular/core';
import {toObservable} from '@angular/core/rxjs-interop';
import {Subscription} from 'rxjs';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {faXmark} from '@fortawesome/free-solid-svg-icons';
import {NumberInputDirective} from '@src/Components/Common/NumberInputDirective';
import {InfoNoteComponent} from '@src/Components/Common/InfoNoteComponent';
import {ItemPickerComponent} from '@src/Components/Common/ItemPickerComponent';
import {ItemPickerOption} from '@src/Components/Common/ItemPickerOption';
import {VersionManager} from '@src/Model/Data/VersionManager';
import {MachineCountingMode} from '@src/Model/Planner/MachineCountingMode';
import {MachineWeight} from '@src/Model/Planner/MachineWeight';
import {MachineCountingOption} from '@src/Components/Planner/Panels/Calculator/Tabs/Optimisation/MachineCountingOption';
import {OptimisationDefaults} from '@src/Model/Planner/OptimisationDefaults';
import {OptimisationSettings} from '@src/Model/Planner/OptimisationSettings';
import {OptimisationPreset} from '@src/Model/Planner/OptimisationPreset';
import {OptimisationPresetId} from '@src/Model/Planner/OptimisationPresetId';
import {OptimisationPresets} from '@src/Model/Planner/OptimisationPresets';
import {PlanManager} from '@src/Model/Planner/PlanManager';
import {Plural} from '@src/Model/Plural';
import {OptimisationGoals} from '@src/Model/Planner/OptimisationGoals';
import {ResourceWeightResolver} from '@src/Model/Planner/ResourceWeightResolver';
import {CalculatorTab} from '@src/Components/Planner/Panels/Calculator/CalculatorTab';
import {CalculatorTabStateService} from '@src/Components/Planner/Panels/Calculator/CalculatorTabStateService';
import {ResourceWeightModeOptions} from '@src/Components/Planner/Panels/Calculator/Tabs/Resources/ResourceWeightModeOptions';

@Component({
	selector: 'calculator-optimisation-tab',
	templateUrl: './CalculatorOptimisationTabComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [NumberInputDirective, FaIconComponent, InfoNoteComponent, ItemPickerComponent],
	styles: [`
		/* Lines up with the labels of the goals that keep their checkbox here. */
		.goal-name { padding-left: var(--bs-form-check-padding-start, 1.5em); }
		.preset-cards {
			display: grid;
			grid-template-columns: repeat(auto-fill, minmax(min(100%, 190px), 1fr));
			gap: 0.5rem;
		}
		.preset-title { grid-column: 1 / -1; }
		.preset-card {
			display: flex;
			align-items: flex-start;
			gap: 0.5rem;
			margin: 0;
			padding: 0.5rem 0.6rem;
			border: 1px solid #4e5d6c;
			background: rgba(0, 0, 0, 0.15);
			cursor: pointer;
		}
		.preset-card .form-check-input { flex: none; margin-top: 0.2em; }
		.preset-card:hover { border-color: #7a8a9a; }
		.preset-card.active { border-color: var(--bs-primary); background: rgba(var(--bs-primary-rgb), 0.12); }
	`],
})
export class CalculatorOptimisationTabComponent implements OnDestroy
{

	public readonly faXmark = faXmark;

	public readonly machineCountingOptions: MachineCountingOption[] = [
		{value: 'fractional', label: 'Partial machines', description: '2.4 machines count as 2.4.'},
		{value: 'whole', label: 'Whole machines', description: 'Every started machine counts, so 2.4 machines count as 3.'},
	];

	public machineWeightRows: MachineWeight[] = [];

	public readonly presets: readonly OptimisationPreset[] = OptimisationPresets.ALL;

	/** Custom… shows the controls even while the values still match a preset. */
	private readonly customOpenSignal = signal(false);

	public readonly checkedPreset: Signal<OptimisationPresetId | 'custom'> = computed(() => {
		const preset = OptimisationPresets.match(this.planManager.activeSettings());
		return preset === null || this.customOpenSignal() ? 'custom' : preset;
	});

	private loadedOwnerId: string | null = null;
	private readonly subscription = new Subscription();

	private readonly ownerId = computed(() =>
		this.planManager.activePlan()?.id ?? this.planManager.activeFolder()?.id ?? null);

	public constructor(
		private readonly goals: OptimisationGoals,
		private readonly weightResolver: ResourceWeightResolver,
		private readonly calculatorTabs: CalculatorTabStateService,
		private readonly planManager: PlanManager,
		private readonly versionManager: VersionManager,
	)
	{
		this.loadedOwnerId = this.ownerId();
		this.loadMachineWeightRows();

		this.subscription.add(
			toObservable(this.ownerId).subscribe(ownerId => {
				if (ownerId === this.loadedOwnerId) return;
				this.loadedOwnerId = ownerId;
				this.customOpenSignal.set(false);
				this.loadMachineWeightRows();
			}),
		);
	}

	public get resourcesEnabled(): boolean
	{
		return this.goals.rawResources();
	}

	public get inputsEnabled(): boolean
	{
		return this.goals.inputs();
	}

	public get powerEnabled(): boolean
	{
		return this.goals.power();
	}

	public get machinesEnabled(): boolean
	{
		return this.goals.machines();
	}

	/** Input weights only count as a goal once the plan has inputs, so they do not silence the warning. */
	public get noneEnabled(): boolean
	{
		return !this.resourcesEnabled && !this.powerEnabled && !this.machinesEnabled && !(this.inputsEnabled && this.hasInputs);
	}

	public get resourcesSummary(): string
	{
		if (!this.resourcesEnabled) {
			return 'Off';
		}
		const settings = this.planManager.activeSettings();
		const mode = settings ? this.weightResolver.modeOf(settings) : 'map';
		return 'On · ' + (ResourceWeightModeOptions.ALL.find(option => option.mode === mode)?.label ?? '');
	}

	public get inputsSummary(): string
	{
		if (!this.inputsEnabled) {
			return 'Off · every input is free';
		}
		const plan = this.planManager.activePlan();
		if (plan === null) {
			return 'On';
		}
		const count = (plan.inputs ?? []).filter(input => input.itemClassName !== '').length;
		return count === 0 ? 'On · no inputs yet' : `On · ${Plural.count(count, 'input')}`;
	}

	public choosePreset(id: OptimisationPresetId): void
	{
		this.customOpenSignal.set(false);
		const settings = this.planManager.activeSettings();
		if (settings !== null && OptimisationPresets.match(settings) !== id) {
			this.planManager.patchActiveSettings(OptimisationPresets.apply(id, settings));
			this.loadMachineWeightRows();
		}
	}

	public chooseCustom(): void
	{
		this.customOpenSignal.set(true);
	}

	public openTab(tab: CalculatorTab): void
	{
		this.calculatorTabs.setActiveTab(tab);
	}

	public get hasInputs(): boolean
	{
		return (this.planManager.activePlan()?.inputs ?? []).some(input => input.itemClassName !== '' && input.amount > 0);
	}

	public get powerWeight(): number
	{
		return this.optimisation()?.powerWeight ?? OptimisationDefaults.powerWeight;
	}

	public get machinesWeight(): number
	{
		return this.optimisation()?.machinesWeight ?? OptimisationDefaults.machinesWeight;
	}

	public get machineCounting(): MachineCountingMode
	{
		return this.optimisation()?.machineCounting ?? 'fractional';
	}

	public get machineWeightOptions(): ItemPickerOption[]
	{
		const data = this.versionManager.activeVersionData();
		if (!data) return [];
		return [...data.getProductionMachines(), ...data.getPowerGenerators()]
			.sort((a, b) => a.name.localeCompare(b.name))
			.map(machine => ({
				value: machine.className,
				label: machine.name,
				iconHash: machine.icon,
			}));
	}

	public setMachineCounting(mode: MachineCountingMode): void
	{
		this.update({machineCounting: mode === 'fractional' ? undefined : mode});
	}

	public onMachineWeightMachineChange(row: MachineWeight, value: string): void
	{
		row.machineClassName = value;
		this.syncMachineWeights();
	}

	public onMachineWeightChange(row: MachineWeight, value: number): void
	{
		if (!isFinite(value) || value < 0) return;
		row.weight = value;
		this.syncMachineWeights();
	}

	public addMachineWeightRow(): void
	{
		this.machineWeightRows.push(this.blankMachineWeightRow());
	}

	public removeMachineWeightRow(index: number): void
	{
		this.machineWeightRows.splice(index, 1);
		if (this.machineWeightRows.length === 0) {
			this.machineWeightRows.push(this.blankMachineWeightRow());
		}
		this.syncMachineWeights();
	}

	public togglePower(): void
	{
		this.update({power: !this.powerEnabled});
	}

	public toggleMachines(): void
	{
		this.update({machines: !this.machinesEnabled});
	}

	public setPowerWeight(value: number): void
	{
		if (isFinite(value) && value >= 0) {
			this.update({powerWeight: value});
		}
	}

	public setMachinesWeight(value: number): void
	{
		if (isFinite(value) && value >= 0) {
			this.update({machinesWeight: value});
		}
	}

	public ngOnDestroy(): void
	{
		this.subscription.unsubscribe();
	}

	private loadMachineWeightRows(): void
	{
		const overrides = this.optimisation()?.machineWeights ?? [];
		this.machineWeightRows = overrides.length > 0
			? overrides.map(row => ({...row}))
			: [this.blankMachineWeightRow()];
	}

	private blankMachineWeightRow(): MachineWeight
	{
		return {machineClassName: '', weight: this.machinesWeight};
	}

	private syncMachineWeights(): void
	{
		const overrides = this.machineWeightRows
			.filter(row => row.machineClassName !== '')
			.map(row => ({...row}));
		this.update({machineWeights: overrides.length > 0 ? overrides : undefined});
	}

	private optimisation(): OptimisationSettings | undefined
	{
		return this.goals.settings();
	}

	private update(partial: Partial<OptimisationSettings>): void
	{
		this.goals.update(partial);
	}
}
