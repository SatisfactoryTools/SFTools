import {ChangeDetectionStrategy, Component, computed, Input} from '@angular/core';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {faCircleExclamation, faRotate} from '@fortawesome/free-solid-svg-icons';
import {CalculationFix} from '@src/Components/Planner/Failure/CalculationFix';
import {CalculationFixService} from '@src/Components/Planner/Failure/CalculationFixService';
import {PlanHistoryService} from '@src/Components/Planner/PlanHistoryService';
import {PlannerActionsService} from '@src/Components/Planner/PlannerActionsService';
import {CalculationProblem} from '@src/Model/Planner/Failure/CalculationProblem';
import {PlanManager} from '@src/Model/Planner/PlanManager';

/**
 * The open plan's result is not current: its last calculation failed (red), or the request changed and it waits for
 * Calculate (amber). "canvas" carries the reason and the fix buttons; "panel" and "calculator" are one-line notes.
 */
@Component({
	selector: 'calculation-state-banner',
	templateUrl: './CalculationStateBannerComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [FaIconComponent],
	styles: `
		:host { display: block; pointer-events: none; }
		:host:empty { display: none; }
		.csb {
			pointer-events: auto;
			max-width: 40rem;
			padding: 0.5rem 0.75rem;
			color: #dfe5ec;
			background: #1b2834;
			border: 1px solid var(--csb-color);
			border-left-width: 4px;
			box-shadow: 0 2px 8px rgba(0, 0, 0, 0.4);
		}
		.csb-failed { --csb-color: #d9534f; }
		.csb-stale { --csb-color: #f0ad4e; }
		.csb-panel { max-width: none; box-shadow: none; margin: 8px 8px 0; padding: 0.375rem 0.625rem; font-size: 0.875rem; }
		.csb-title { display: flex; align-items: baseline; gap: 0.5rem; flex-wrap: wrap; }
		.csb-title fa-icon { color: var(--csb-color); }
		.csb-title b { font-weight: 600; }
		.csb-sub { color: #aab4be; }
		.csb-text { margin: 0.25rem 0 0; }
		.csb-problem { margin-top: 0.375rem; }
		.csb-fixes { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-top: 0.25rem; }
		.csb-label { color: #aab4be; font-size: 0.875rem; }
		.csb-actions { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 0.5rem; }
		.csb-actions:empty { display: none; }
		.csb-inline { display: flex; flex-wrap: wrap; align-items: center; gap: 0.25rem 0.75rem; }
		.csb-inline .btn { margin-left: auto; }
	`,
})
export class CalculationStateBannerComponent
{

	@Input() public variant: 'canvas' | 'panel' | 'calculator' = 'canvas';

	public readonly faCircleExclamation = faCircleExclamation;
	public readonly faRotate = faRotate;

	public readonly failure = computed(() => this.planManager.activePlanFailure());

	public readonly hasGraph = computed(() => (this.planManager.activePlan()?.graph?.nodes.length ?? 0) > 0);

	public readonly state = computed<'failed' | 'stale' | null>(() => {
		const plan = this.planManager.activePlan();
		if (plan === null || this.actions.isCalculating()) {
			return this.failure() !== null && plan !== null ? 'failed' : null;
		}
		if (this.failure() !== null) {
			return 'failed';
		}
		return this.hasGraph() && (plan.metadata.recalculationNeeded ?? false) ? 'stale' : null;
	});

	public readonly undoLabel = computed(() => this.planManager.activePlanReadOnly() ? null : this.history.lastLabel());

	public readonly readOnly = computed(() => this.planManager.activePlanReadOnly());

	public constructor(
		private readonly planManager: PlanManager,
		private readonly actions: PlannerActionsService,
		private readonly history: PlanHistoryService,
		public readonly fixService: CalculationFixService,
	)
	{
	}

	public fixesFor(problem: CalculationProblem): CalculationFix[]
	{
		return this.fixService.fixesFor(problem);
	}

	public undo(): void
	{
		this.actions.requestUndo();
	}

	public calculate(): void
	{
		this.actions.requestCalculate();
	}

}
