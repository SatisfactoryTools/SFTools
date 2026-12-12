import {Component, OnDestroy, ChangeDetectionStrategy, Signal, computed} from '@angular/core';
import {toObservable} from '@angular/core/rxjs-interop';
import {Subscription} from 'rxjs';
import {FormsModule} from '@angular/forms';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {faLink, faXmark} from '@fortawesome/free-solid-svg-icons';
import {NumberInputDirective} from '@src/Components/Common/NumberInputDirective';
import {AppTooltipDirective} from '@src/Components/Common/AppTooltipDirective';
import {InfoNoteComponent} from '@src/Components/Common/InfoNoteComponent';
import {ItemPickerComponent} from '@src/Components/Common/ItemPickerComponent';
import {ItemPickerOption} from '@src/Components/Common/ItemPickerOption';
import {ItemForm} from '@src/Model/API/Schema/Data/Parts/ItemForm';
import {VersionManager} from '@src/Model/Data/VersionManager';
import {MakeableItemsResolver} from '@src/Model/Planner/MakeableItemsResolver';
import {OptimisationGoals} from '@src/Model/Planner/OptimisationGoals';
import {Plan} from '@src/Model/Planner/Plan';
import {PlanInput} from '@src/Model/Planner/PlanInput';
import {PlanManager} from '@src/Model/Planner/PlanManager';
import {ResourcePoolService} from '@src/Model/Planner/Pool/ResourcePoolService';
import {ResourceWeightResolver} from '@src/Model/Planner/ResourceWeightResolver';
import {SettingsGroupLocks} from '@src/Model/Planner/SettingsGroupLocks';

@Component({
	selector: 'calculator-input-tab',
	templateUrl: './CalculatorInputTabComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [NumberInputDirective, FormsModule, FaIconComponent, ItemPickerComponent, InfoNoteComponent, AppTooltipDirective],
})
export class CalculatorInputTabComponent implements OnDestroy
{

	/** Default weight of a fluid or gas input - they have no sink value to price them by. */
	public static readonly FLUID_WEIGHT = 0.01;

	public readonly faXmark = faXmark;
	public readonly faLink = faLink;

	public rows: PlanInput[] = [];

	public readonly weightsEnabled: Signal<boolean>;

	/** The goal switch belongs to the optimisation group, which a folder or parent plan can lock. */
	public readonly weightsLock: Signal<string | null> = computed(() => this.groupLocks.reasonOf('optimisation'));

	private readonly resourceWeights: Signal<Record<string, number>> = computed(() => {
		const settings = this.planManager.activeSettings();
		const data = this.versionManager.activeVersionData();
		return settings && data ? this.weightResolver.resolve(settings, this.limitsInForce(), data) : {};
	});

	private loadedPlanId: string | null = null;
	private loadedInputs: string | null = null;
	private readonly subscription = new Subscription();

	public constructor(
		private readonly goals: OptimisationGoals,
		private readonly groupLocks: SettingsGroupLocks,
		private readonly planManager: PlanManager,
		private readonly versionManager: VersionManager,
		private readonly makeableItems: MakeableItemsResolver,
		private readonly pool: ResourcePoolService,
		private readonly weightResolver: ResourceWeightResolver,
	)
	{
		this.weightsEnabled = goals.inputs;
		const initial = this.planManager.activePlan();
		if (initial) {
			this.loadedPlanId = initial.id;
			this.loadRows(initial);
		}

		this.subscription.add(
			toObservable(this.planManager.activePlan).subscribe(plan => {
				// Skip echoes of this tab's own sync(); anything else replaces the row drafts.
				if (!plan || (plan.id === this.loadedPlanId && JSON.stringify(plan.inputs) === this.loadedInputs)) return;
				this.loadedPlanId = plan.id;
				this.loadRows(plan);
			}),
		);
	}

	public get itemOptions(): ItemPickerOption[]
	{
		return this.makeableItems.applyToActivePlan(
			[...(this.versionManager.activeVersionData()?.items ?? [])]
				.sort((a, b) => a.name.localeCompare(b.name))
				.map(item => ({value: item.className, label: item.name, iconHash: item.icon})),
		);
	}

	public onItemChange(row: PlanInput, value: string): void
	{
		if (row.weight === this.defaultWeightFor(row.itemClassName)) {
			row.weight = this.defaultWeightFor(value);
		}
		row.itemClassName = value;
		this.sync();
	}

	public addRow(): void
	{
		this.rows.push({itemClassName: '', amount: 10, weight: this.defaultWeightFor('')});
		this.sync();
	}

	public defaultWeightFor(itemClassName: string): number
	{
		const item = this.versionManager.activeItem(itemClassName);
		if (!item) return 1;
		const resourceWeight = this.resourceWeights()[itemClassName];
		if (resourceWeight !== undefined) return this.weightResolver.round(resourceWeight / 2);
		if (item.form !== ItemForm.Solid) return CalculatorInputTabComponent.FLUID_WEIGHT;
		return item.sinkPoints > 0 ? this.weightResolver.round(item.sinkPoints / 1000) : 1;
	}

	public toggleInfinite(row: PlanInput): void
	{
		if (row.infinite) {
			delete row.infinite;
		} else {
			row.infinite = true;
		}
		this.sync();
	}

	public removeRow(index: number): void
	{
		this.rows.splice(index, 1);
		this.sync();
	}

	public sync(): void
	{
		const plan = this.planManager.activePlan();
		if (plan) {
			this.loadedInputs = JSON.stringify(this.rows);
			this.planManager.setInputs(plan.id, this.rows);
		}
	}

	public setWeightsEnabled(enabled: boolean): void
	{
		this.goals.update({inputs: enabled});
	}

	public ngOnDestroy(): void
	{
		this.subscription.unsubscribe();
	}

	private limitsInForce(): Record<string, number>
	{
		const plan = this.planManager.activePlan();
		if (plan) {
			return this.pool.effectiveLimits(plan);
		}
		return this.planManager.activeFolder()?.settings?.resourceLimits ?? {};
	}

	private loadRows(plan: Plan): void
	{
		this.loadedInputs = JSON.stringify(plan.inputs);
		this.rows = plan.inputs.map(input => ({...input}));
	}

}
