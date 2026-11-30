import {Component, ChangeDetectionStrategy, EventEmitter, Input, Output} from '@angular/core';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {faDownload} from '@fortawesome/free-solid-svg-icons';
import {InfoNoteComponent} from '@src/Components/Common/InfoNoteComponent';
import {SupporterBadgeComponent} from '@src/Components/Supporters/SupporterBadgeComponent';

@Component({
	selector: 'read-only-plan-banner',
	templateUrl: './ReadOnlyPlanBannerComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [FaIconComponent, InfoNoteComponent, SupporterBadgeComponent],
	host: {class: 'd-block p-3'},
})
export class ReadOnlyPlanBannerComponent
{

	public readonly faDownload = faDownload;

	@Input({required: true}) public name = '';
	@Input({required: true}) public badge = '';
	@Input() public supporter: boolean | undefined = false;
	@Output() public add = new EventEmitter<void>();

}
