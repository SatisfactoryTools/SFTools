import {Component, ChangeDetectionStrategy, Input} from '@angular/core';

@Component({
	selector: 'page-loader',
	changeDetection: ChangeDetectionStrategy.Eager,
	template: `
		<div class="page-loader" role="status">
			<span class="spinner-border text-light" aria-hidden="true"></span>
			<span>{{ label }}</span>
		</div>
	`,
	styles: `
		:host { display: block; }
		.page-loader {
			display: flex;
			flex-direction: column;
			align-items: center;
			gap: 1rem;
			padding: 18vh 1rem 2rem;
			color: var(--sf-muted);
			font-size: 1.1rem;
		}
		.spinner-border {
			--bs-spinner-border-width: 0.25rem;
			border-color: rgba(255, 255, 255, 0.2);
			border-top-color: var(--sf-orange-text);
		}
	`,
})
export class PageLoaderComponent
{

	@Input() public label = 'Loading…';

}
