import {InfoNoteComponent} from '@src/Components/Common/InfoNoteComponent';
import {PlanManager} from '@src/Model/Planner/PlanManager';
import {Plural} from '@src/Model/Plural';
import {Component, ChangeDetectionStrategy, computed} from '@angular/core';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {faArrowLeft, faCamera, faCheck, faCopy, faLink} from '@fortawesome/free-solid-svg-icons';
import {ModalComponent} from '@src/Components/Common/ModalComponent';
import {HelpButtonComponent} from '@src/Components/Help/HelpButtonComponent';
import {ShareDialogService} from '@src/Components/Planner/Share/ShareDialogService';
import {AppPlatform} from '@src/Model/Desktop/AppPlatform';

/** Only the picked kind of link is shown: showing both at once meant people copied whichever box was already filled in instead of choosing. */
@Component({
	selector: 'plan-share-dialog',
	templateUrl: './PlanShareDialogComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [FaIconComponent, ModalComponent, HelpButtonComponent, InfoNoteComponent],
	styles: `
		.share-dialog {
			width: min(560px, calc(100vw - 2rem));
		}
		.share-option {
			display: block;
			width: 100%;
			text-align: left;
			padding: 0.65rem 0.8rem;
			border: 1px solid rgba(255, 255, 255, 0.15);
			background: rgba(255, 255, 255, 0.03);
			color: inherit;
			transition: background 0.15s, border-color 0.15s;
		}
		.share-option:hover:not(:disabled) {
			background: rgba(255, 255, 255, 0.08);
			border-color: rgba(255, 255, 255, 0.35);
		}
		.share-option:disabled {
			opacity: 0.6;
			cursor: default;
		}
	`,
})
export class PlanShareDialogComponent
{

	public readonly faArrowLeft = faArrowLeft;
	public readonly faCamera = faCamera;
	public readonly faCheck = faCheck;
	public readonly faCopy = faCopy;
	public readonly faLink = faLink;

	/** The recipient sees exactly what is stored, a failed calculation's last good result included. */
	public readonly failedNote = computed(() => {
		const target = this.dialog.target();
		if (target === null) {
			return null;
		}
		if (target.type !== 'folder') {
			return this.planManager.findPlan(target.id)?.metadata.calculationFailure !== undefined
				? "This plan's last calculation failed. The person you share it with will see the last result that worked."
				: null;
		}
		if (this.dialog.isEmptyFolder(target)) {
			return 'This folder has no plans yet. The person you share it with will see an empty folder.';
		}
		const failed = this.planManager.innerPlans(target.id).filter(plan => plan.metadata.calculationFailure !== undefined).length;
		return failed === 0 ? null : `${Plural.count(failed, 'plan')} in this folder couldn't be calculated. The person you share it with will see the last results that worked.`;
	});

	public constructor(
		public readonly dialog: ShareDialogService,
		protected readonly platform: AppPlatform,
		private readonly planManager: PlanManager,
	)
	{
	}

	public close(): void
	{
		this.dialog.close();
	}

}
