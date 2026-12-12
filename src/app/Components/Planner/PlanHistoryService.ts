import {computed, effect, Injectable, OnDestroy, Signal, signal, untracked} from '@angular/core';
import {PlannerActionsService} from '@src/Components/Planner/PlannerActionsService';
import {PlanChangeDescriber} from '@src/Model/Planner/History/PlanChangeDescriber';
import {PlanHistoryCapturer} from '@src/Model/Planner/History/PlanHistoryCapturer';
import {PlanHistoryEntry} from '@src/Model/Planner/History/PlanHistoryEntry';
import {PlanHistoryState} from '@src/Model/Planner/History/PlanHistoryState';
import {PlanHistoryStep} from '@src/Model/Planner/History/PlanHistoryStep';
import {Plan} from '@src/Model/Planner/Plan';
import {PlanManager} from '@src/Model/Planner/PlanManager';

/**
 * One history for the open plan: request, inputs, plan settings and graph. A step runs from one settled state (no
 * automatic calculation waiting or running, no text field being typed into) to the next, so everything in between,
 * the calculations included, is undone together and the request always matches its graph.
 */
@Injectable()
export class PlanHistoryService implements OnDestroy
{

	private static readonly MAX_DEPTH = 50;

	private readonly undoStackSignal = signal<PlanHistoryEntry[]>([]);
	private readonly redoStackSignal = signal<PlanHistoryEntry[]>([]);
	private readonly openStepSignal = signal<PlanHistoryStep | null>(null);

	private readonly pendingSignal = signal(false);
	private readonly typingSignal = signal(false);

	public readonly canUndo: Signal<boolean> = computed(() => this.undoStackSignal().length > 0 || this.openStepSignal() !== null);
	public readonly canRedo: Signal<boolean> = computed(() => this.redoStackSignal().length > 0);
	public readonly hasOpenStep: Signal<boolean> = computed(() => this.openStepSignal() !== null);

	/** What Ctrl+Z would undo now; null when there is nothing or the step is still open. */
	public readonly lastLabel: Signal<string | null> = computed(() => {
		const stack = this.undoStackSignal();
		return this.openStepSignal() === null && stack.length > 0 ? stack[stack.length - 1].label : null;
	});

	private trackedPlanId: string | null = null;
	private settled: PlanHistoryState | null = null;
	private lastSeen: Plan | null = null;
	private restoring = false;
	private calculationSeen = false;
	private closeTimer: ReturnType<typeof setTimeout> | null = null;

	private readonly onFocusChange = (): void => {
		// focusout fires before the next element takes focus.
		setTimeout(() => this.typingSignal.set(PlanHistoryService.isTypingField(document.activeElement)));
	};

	public constructor(
		private readonly planManager: PlanManager,
		private readonly actions: PlannerActionsService,
		private readonly capturer: PlanHistoryCapturer,
		private readonly describer: PlanChangeDescriber,
	)
	{
		document.addEventListener('focusin', this.onFocusChange);
		document.addEventListener('focusout', this.onFocusChange);
		effect(() => {
			this.planManager.activePlan();
			this.actions.isCalculating();
			this.pendingSignal();
			this.typingSignal();
			untracked(() => this.evaluate());
		});
	}

	public ngOnDestroy(): void
	{
		document.removeEventListener('focusin', this.onFocusChange);
		document.removeEventListener('focusout', this.onFocusChange);
		if (this.closeTimer !== null) {
			clearTimeout(this.closeTimer);
		}
	}

	/** A plan was (re)rendered: its history starts from here. */
	public track(plan: Plan | null): void
	{
		this.undoStackSignal.set([]);
		this.redoStackSignal.set([]);
		this.openStepSignal.set(null);
		this.trackedPlanId = plan?.id ?? null;
		this.settled = plan !== null && !this.planManager.isReadOnlyPlan(plan.id) ? this.capture(plan) : null;
		this.lastSeen = plan;
	}

	/** An automatic calculation is waiting for its delay: the plan is not settled yet. */
	public setPending(pending: boolean): void
	{
		this.pendingSignal.set(pending);
	}

	/** Names the open step (or the next one) instead of a description worked out from the difference. */
	public note(label: string): void
	{
		const step = this.ensureStep();
		if (step !== null && !step.notes.includes(label)) {
			step.notes.push(label);
		}
	}

	public isRestoring(): boolean
	{
		return this.restoring;
	}

	public beginRestore(): void
	{
		this.restoring = true;
	}

	public endRestore(): void
	{
		this.restoring = false;
		const plan = this.planManager.activePlan();
		if (plan !== null && plan.id === this.trackedPlanId) {
			this.settled = this.capture(plan);
			this.lastSeen = plan;
		}
	}

	/** The open step is dropped (its calculation is cancelled by the caller) and can be redone, calculating again. */
	public abandonOpenStep(): PlanHistoryEntry | null
	{
		const step = this.openStepSignal();
		const plan = this.planManager.activePlan();
		if (step === null || plan === null) {
			return null;
		}
		const after = this.capture(plan);
		const entry: PlanHistoryEntry = {before: step.before, after, label: this.describer.describe(step.before, after, step.notes, false), recalculate: true};
		this.openStepSignal.set(null);
		this.redoStackSignal.update(stack => [...stack, entry]);
		return entry;
	}

	public popUndo(): PlanHistoryEntry | null
	{
		const stack = this.undoStackSignal();
		if (stack.length === 0 || this.openStepSignal() !== null) {
			return null;
		}
		const entry = stack[stack.length - 1];
		this.undoStackSignal.set(stack.slice(0, -1));
		this.redoStackSignal.update(redo => [...redo, entry]);
		return entry;
	}

	public popRedo(): PlanHistoryEntry | null
	{
		const stack = this.redoStackSignal();
		if (stack.length === 0) {
			return null;
		}
		const entry = stack[stack.length - 1];
		this.redoStackSignal.set(stack.slice(0, -1));
		if (!entry.recalculate) {
			this.undoStackSignal.update(undo => [...undo, entry].slice(-PlanHistoryService.MAX_DEPTH));
		}
		return entry;
	}

	/** A redo that calculates again: the step stays open until that calculation lands, like the original edit. */
	public reopen(entry: PlanHistoryEntry): void
	{
		this.openStepSignal.set({before: entry.before, calculated: false, notes: []});
	}

	private evaluate(): void
	{
		if (this.restoring) {
			return;
		}
		const plan = this.planManager.activePlan();
		if (plan === null || plan.id !== this.trackedPlanId || this.settled === null) {
			return;
		}
		const step = this.openStepSignal();
		if (this.actions.isCalculating()) {
			this.calculationSeen = true;
			if (step !== null) {
				step.calculated = true;
			}
		}
		if (plan !== this.lastSeen) {
			this.lastSeen = plan;
			if (step === null) {
				const current = this.capture(plan);
				if (current.key !== this.settled.key) {
					this.openStepSignal.set({before: this.settled, calculated: this.calculationSeen, notes: []});
				} else {
					this.refreshSettled(current);
				}
			}
		}
		if (step === null && this.openStepSignal() === null && !this.actions.isCalculating() && !this.pendingSignal()) {
			this.calculationSeen = false;
		}
		if (this.openStepSignal() !== null) {
			this.scheduleClose();
		}
	}

	/** Deferred a tick: the automatic calculation marks itself as waiting right after the change that triggers it. */
	private scheduleClose(): void
	{
		if (this.closeTimer !== null) {
			clearTimeout(this.closeTimer);
		}
		this.closeTimer = setTimeout(() => {
			this.closeTimer = null;
			this.tryClose();
		});
	}

	private tryClose(): void
	{
		const step = this.openStepSignal();
		const plan = this.planManager.activePlan();
		if (step === null || plan === null || plan.id !== this.trackedPlanId || this.restoring) {
			return;
		}
		const busy = this.actions.isCalculating() || this.pendingSignal() || (this.typingSignal() && !step.calculated);
		if (busy) {
			return;
		}
		const after = this.capture(plan);
		this.openStepSignal.set(null);
		this.lastSeen = plan;
		this.settled = after;
		this.calculationSeen = false;
		if (after.key === step.before.key && step.notes.length === 0) {
			return;
		}
		const entry: PlanHistoryEntry = {before: step.before, after, label: this.describer.describe(step.before, after, step.notes, step.calculated), recalculate: false};
		this.undoStackSignal.update(stack => [...stack, entry].slice(-PlanHistoryService.MAX_DEPTH));
		this.redoStackSignal.set([]);
	}

	/** Metadata (a failure reason worked out later, achieved maximums) and node moves update the state without a step. */
	private refreshSettled(current: PlanHistoryState): void
	{
		this.settled = current;
		const stack = this.undoStackSignal();
		const top = stack[stack.length - 1];
		if (top !== undefined && top.after.key === current.key) {
			this.undoStackSignal.set([...stack.slice(0, -1), {...top, after: current}]);
		}
	}

	private ensureStep(): PlanHistoryStep | null
	{
		const existing = this.openStepSignal();
		if (existing !== null) {
			return existing;
		}
		if (this.settled === null) {
			return null;
		}
		const step: PlanHistoryStep = {before: this.settled, calculated: false, notes: []};
		this.openStepSignal.set(step);
		this.scheduleClose();
		return step;
	}

	private capture(plan: Plan): PlanHistoryState
	{
		return this.capturer.capture(plan, this.planManager.subplansOf(plan.id));
	}

	private static isTypingField(element: Element | null): boolean
	{
		if (element instanceof HTMLTextAreaElement || (element instanceof HTMLElement && element.isContentEditable)) {
			return true;
		}
		return element instanceof HTMLInputElement
			&& !['checkbox', 'radio', 'button', 'submit', 'reset', 'file', 'color', 'range'].includes(element.type);
	}

}
