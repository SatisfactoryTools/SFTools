import {Component, ChangeDetectionStrategy, Input} from '@angular/core';
import {BackLinkComponent} from '@src/Components/Common/BackLinkComponent';

/** The one frame of the site pages (Settings, About, Account, Mods…): width, back link and title sit in the same place on each. */
@Component({
	selector: 'page-frame',
	templateUrl: './PageFrameComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [BackLinkComponent],
	styles: [`
		:host {
			display: block;
			max-width: 1140px;
			margin: 0 auto;
			padding: 3rem 0.75rem;
		}
		.page-body.narrow {
			max-width: 760px;
		}
		@media (max-width: 575.98px) {
			:host {
				padding-top: 1.5rem;
			}
		}
	`],
})
export class PageFrameComponent
{

	/** '' leaves the h1 to the page (a page whose title is an editable field or a custom header). */
	@Input() public title = '';
	@Input() public backLink: string | string[] | null = '/';
	@Input() public backLabel = 'Home';
	/** Keeps the body at a readable line length; the header still lines up with the other pages. */
	@Input() public narrow = false;

}
