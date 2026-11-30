import {Component, ChangeDetectionStrategy} from '@angular/core';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {faLinkSlash} from '@fortawesome/free-solid-svg-icons';
import {ModalComponent} from '@src/Components/Common/ModalComponent';
import {ActivePlanLinkManager} from '@src/Model/PlanLinks/ActivePlanLinkManager';

/** Without this a dead plan link silently showed the viewer their own last plan, which looks like the link worked. */
@Component({
	selector: 'plan-link-unavailable-dialog',
	templateUrl: './PlanLinkUnavailableDialogComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [FaIconComponent, ModalComponent],
	styles: `
		.link-dialog {
			width: min(460px, calc(100vw - 2rem));
		}
	`,
})
export class PlanLinkUnavailableDialogComponent
{

	public readonly faLinkSlash = faLinkSlash;

	public constructor(private readonly planLink: ActivePlanLinkManager)
	{
	}

	public close(): void
	{
		this.planLink.dismissUnavailable();
	}

}
