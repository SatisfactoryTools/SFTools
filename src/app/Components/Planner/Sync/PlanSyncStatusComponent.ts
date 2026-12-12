import {Component, ChangeDetectionStrategy, Input, Signal, computed} from '@angular/core';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {faCloudArrowUp} from '@fortawesome/free-solid-svg-icons';
import {AppTooltipDirective} from '@src/Components/Common/AppTooltipDirective';
import {PlanManager} from '@src/Model/Planner/PlanManager';

/** Stays up while plan edits are not in the account yet; there is no "saved" counterpart, saving is the normal state. */
@Component({
	selector: 'plan-sync-status',
	templateUrl: './PlanSyncStatusComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [FaIconComponent, AppTooltipDirective],
	styles: [`
		:host { display: contents; }
		.sync-chip {
			display: inline-flex;
			align-items: center;
			gap: 6px;
			padding: 1px 8px;
			border: 1px solid #a87a2d;
			background: #3b3324;
			color: #f3d9a8;
			white-space: nowrap;
		}
		.sync-chip:hover { background: #4a3f2a; }
		.sync-chip .retry { text-decoration: underline; }
		.sync-block {
			display: flex;
			align-items: flex-start;
			gap: 0.5rem;
			margin: 0.25rem 0 0.5rem;
			padding: 0.4rem 0.6rem;
			font-size: 0.875rem;
			line-height: 1.4;
			color: #e9dcb8;
			background: rgba(240, 173, 78, 0.12);
			border-left: 3px solid #f0ad4e;
		}
		.sync-block fa-icon { color: #f0ad4e; margin-top: 0.15em; }
		.sync-block .body { flex-grow: 1; min-width: 0; }
		.sync-block .btn { flex-shrink: 0; }
	`],
})
export class PlanSyncStatusComponent
{

	@Input() public compact = false;

	public readonly faCloudArrowUp = faCloudArrowUp;

	public readonly visible: Signal<boolean>;

	public readonly waitingForChoice: Signal<boolean>;

	public readonly detail: Signal<string> = computed(() => {
		if (this.planManager.syncStatus() === 'conflict') {
			return 'Not saved yet. This plan was also changed somewhere else. Pick which version to keep.';
		}
		const failure = this.planManager.syncFailure();
		if (failure?.offline) {
			return 'Not saved – no connection. We\'ll keep trying.';
		}
		if (failure?.message) {
			return `Not saved. ${failure.message}`;
		}
		return 'Not saved – the server didn\'t answer. We\'ll keep trying.';
	});

	public readonly countText: Signal<string> = computed(() => {
		const count = this.planManager.unsavedPlanIds().size;
		return count > 1 ? `${count} plans have changes that are not in your account yet.` : '';
	});

	public constructor(private readonly planManager: PlanManager)
	{
		this.visible = planManager.hasUnsavedChanges;
		this.waitingForChoice = computed(() => planManager.syncStatus() === 'conflict');
	}

	public retry(): void
	{
		this.planManager.retrySave();
	}

}
