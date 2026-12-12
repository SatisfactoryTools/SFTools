import {Component, ChangeDetectionStrategy, Signal, computed} from '@angular/core';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {faCodeCompare} from '@fortawesome/free-solid-svg-icons';
import {FocusOnInitDirective} from '@src/Components/Common/FocusOnInitDirective';
import {ModalComponent} from '@src/Components/Common/ModalComponent';
import {PlanConflictChoice} from '@src/Model/Planner/PlanConflictChoice';
import {PlanManager} from '@src/Model/Planner/PlanManager';
import {PlanNameResolver} from '@src/Model/Planner/PlanNameResolver';

@Component({
	selector: 'plan-conflict-dialog',
	templateUrl: './PlanConflictDialogComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [ModalComponent, FaIconComponent, FocusOnInitDirective],
	styles: `
		.conflict-card { width: min(500px, calc(100vw - 2rem)); }
		.choice {
			display: flex;
			flex-direction: column;
			align-items: flex-start;
			width: 100%;
			text-align: left;
			gap: 2px;
		}
		.choice small { opacity: 0.85; font-weight: 400; }
		@media (max-width: 575.98px) {
			.conflict-card { width: 100%; }
		}
	`,
})
export class PlanConflictDialogComponent
{

	public readonly faCodeCompare = faCodeCompare;

	public readonly name: Signal<string> = computed(() => {
		const conflict = this.planManager.syncConflict();
		return conflict === null ? '' : this.planNames.displayName(conflict.local);
	});

	public constructor(
		public readonly planManager: PlanManager,
		private readonly planNames: PlanNameResolver,
	)
	{
	}

	public choose(choice: PlanConflictChoice): void
	{
		this.planManager.resolveConflict(choice, this.name());
	}

}
