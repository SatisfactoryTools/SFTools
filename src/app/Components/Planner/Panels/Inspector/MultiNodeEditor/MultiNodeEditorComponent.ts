import {Component, ChangeDetectionStrategy, Signal, computed, input, linkedSignal} from '@angular/core';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {faCheck, faLock, faLockOpen, faObjectGroup, faRotateLeft, faTrashCan} from '@fortawesome/free-solid-svg-icons';
import {AppTooltipDirective} from '@src/Components/Common/AppTooltipDirective';
import {GameIconComponent} from '@src/Components/Common/GameIconComponent';
import {PlannerActionsService} from '@src/Components/Planner/PlannerActionsService';
import {ClockSpeedInputComponent} from '@src/Components/Planner/Panels/Calculator/Tabs/Overclocking/ClockSpeedInputComponent';
import {GoToNodeButtonComponent} from '@src/Components/Planner/Panels/GoToNode/GoToNodeButtonComponent';
import {InspectorMenuButtonComponent} from '@src/Components/Planner/Panels/Inspector/InspectorMenuButtonComponent';
import {VersionManager} from '@src/Model/Data/VersionManager';
import {Formulas} from '@src/Model/Planner/Formulas';
import {SelectionClockSetter} from '@src/Model/Planner/Selection/SelectionClockSetter';
import {SelectionTotals} from '@src/Model/Planner/Selection/SelectionTotals';
import {SelectionTotalsCalculator} from '@src/Model/Planner/Selection/SelectionTotalsCalculator';
import {Node} from '@src/Model/Planner/Solver/Response/Node';
import {SpecialClasses} from '@src/Model/Planner/SpecialClasses';
import {RateFormatter} from '@src/Model/RateFormatter';

@Component({
	selector: 'multi-node-editor',
	changeDetection: ChangeDetectionStrategy.Eager,
	templateUrl: './MultiNodeEditorComponent.html',
	imports: [FaIconComponent, AppTooltipDirective, GameIconComponent, ClockSpeedInputComponent, GoToNodeButtonComponent, InspectorMenuButtonComponent],
	styles: [`
		.totals th { font-weight: normal; color: var(--bs-secondary-color); }
		.totals td { text-align: right; white-space: nowrap; }
		.actions { display: flex; flex-wrap: wrap; gap: 0.25rem; }
		.actions > .btn { flex: 1 1 auto; }
	`],
})
export class MultiNodeEditorComponent
{

	public readonly nodes = input.required<Node[]>();

	public readonly faObjectGroup = faObjectGroup;
	public readonly faLock = faLock;
	public readonly faLockOpen = faLockOpen;
	public readonly faCheck = faCheck;
	public readonly faRotateLeft = faRotateLeft;
	public readonly faTrashCan = faTrashCan;

	public readonly nodeIds: Signal<string[]>;
	public readonly totals: Signal<SelectionTotals>;
	public readonly allDone: Signal<boolean>;
	public readonly lockableIds: Signal<string[]>;
	public readonly anyUnlocked: Signal<boolean>;
	public readonly anyLocked: Signal<boolean>;
	public readonly clockableIds: Signal<string[]>;
	public readonly clockChanges: Signal<number>;
	public readonly sloopIcon: Signal<string | null>;
	public readonly shardIcon: Signal<string | null>;

	/** Follows the selection, so a draft clock is dropped once the nodes change. */
	private readonly clockSignal = linkedSignal(() => this.clockSetter.commonClock(this.nodes()) ?? 100);
	public readonly clock: Signal<number> = this.clockSignal.asReadonly();

	public constructor(
		public readonly rateFormatter: RateFormatter,
		private readonly actions: PlannerActionsService,
		private readonly clockSetter: SelectionClockSetter,
		totalsCalculator: SelectionTotalsCalculator,
		versionManager: VersionManager,
	)
	{
		this.nodeIds = computed(() => this.nodes().map(node => node.id));
		this.totals = computed(() => totalsCalculator.totals(this.nodes()));
		this.allDone = computed(() => this.nodes().every(node => node.done));
		const lockable = computed(() => this.nodes().filter(node => node.canToggleLock()));
		this.lockableIds = computed(() => lockable().map(node => node.id));
		this.anyUnlocked = computed(() => lockable().some(node => !node.locked));
		this.anyLocked = computed(() => lockable().some(node => node.locked));
		this.clockableIds = computed(() => this.nodes().filter(node => this.clockSetter.isClockable(node)).map(node => node.id));
		this.clockChanges = computed(() => this.nodes().filter(node => this.clockSetter.changes(node, this.clock())).length);
		this.sloopIcon = computed(() => versionManager.activeVersionData()?.iconForClassName(SpecialClasses.SomersloopItem) ?? null);
		this.shardIcon = computed(() => versionManager.activeVersionData()?.iconForClassName(SpecialClasses.PowerShardItem) ?? null);
	}

	public setClock(value: number): void
	{
		this.clockSignal.set(Formulas.clampClock(value));
	}

	public applyClock(event: Event): void
	{
		event.preventDefault();
		if (this.clockChanges() > 0) {
			this.actions.requestNodeClock({nodeIds: this.nodeIds(), clockSpeed: this.clock()});
		}
	}

	public toggleDone(): void
	{
		this.actions.requestNodeDone({nodeIds: this.nodeIds(), done: !this.allDone()});
	}

	public setLocked(locked: boolean): void
	{
		this.actions.requestNodeLock({nodeIds: this.lockableIds(), locked});
	}

	public delete(): void
	{
		this.actions.requestNodeDelete(this.nodeIds());
	}

}
