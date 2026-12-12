import {Component, ChangeDetectionStrategy, Input} from '@angular/core';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {faRotate} from '@fortawesome/free-solid-svg-icons';
import {CalculationStateBannerComponent} from '@src/Components/Planner/Failure/CalculationStateBannerComponent';
import {PlanSyncStatusComponent} from '@src/Components/Planner/Sync/PlanSyncStatusComponent';
import {PlanManager} from '@src/Model/Planner/PlanManager';

/** Over the canvas: a failed or out-of-date result, the open plan changed elsewhere, and on phones (no status bar) the not-saved marker. */
@Component({
	selector: 'planner-sync-notices',
	templateUrl: './PlannerSyncNoticesComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [FaIconComponent, PlanSyncStatusComponent, CalculationStateBannerComponent],
	styles: `
		:host {
			display: flex;
			flex-direction: column;
			align-items: center;
			gap: 8px;
			pointer-events: none;
		}
		.remote-update {
			display: flex;
			flex-wrap: wrap;
			align-items: center;
			gap: 8px 12px;
			max-width: 34rem;
			padding: 0.5rem 0.75rem;
			color: #dfe5ec;
			background: #1b2834;
			border: 1px solid #5bc0de;
			box-shadow: 0 2px 8px rgba(0, 0, 0, 0.4);
			pointer-events: auto;
		}
		.remote-update fa-icon { color: #5bc0de; }
		.remote-update .text { flex: 1 1 14rem; min-width: 0; }
		.remote-update .actions { display: flex; gap: 6px; }
		.chip { pointer-events: auto; }
	`,
})
export class PlannerSyncNoticesComponent
{

	/** Phones have no status bar to show the not-saved marker in. */
	@Input() public withSyncStatus = false;

	public readonly faRotate = faRotate;

	public constructor(public readonly planManager: PlanManager)
	{
	}

}
