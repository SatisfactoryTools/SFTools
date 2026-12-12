import {Component, ChangeDetectionStrategy, Input} from '@angular/core';
import {NgTemplateOutlet} from '@angular/common';
import {RouterLink} from '@angular/router';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {FeatureCardItem} from '@src/Components/Common/FeatureCardItem';
import {FeatureCardVariant} from '@src/Components/Common/FeatureCardVariant';

@Component({
	selector: 'feature-card',
	templateUrl: './FeatureCardComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [RouterLink, FaIconComponent, NgTemplateOutlet],
	styles: [`
		/* The card itself is the grid item of the page's feature list. */
		:host {
			display: contents;
		}
		.feature {
			display: flex;
			color: inherit;
			text-decoration: none;
		}
		/* Pages with selectable text keep links that act as buttons app-like. */
		a.feature {
			-webkit-user-select: none;
			user-select: none;
		}
		.feature-icon {
			flex-shrink: 0;
			display: inline-flex;
			align-items: center;
			justify-content: center;
			color: var(--sf-orange-text);
		}
		.feature-title {
			font-weight: 600;
		}
		.feature-text {
			color: var(--sf-muted);
			margin: 0;
		}

		.feature-home {
			align-items: flex-start;
			gap: 0.75rem;
			padding: 0.75rem 0.9rem;
			background: rgba(var(--bs-dark-rgb), 0.7);
			border: 1px solid rgba(78, 93, 108, 0.7);
			transition: border-color 0.15s, transform 0.15s, box-shadow 0.15s;
		}
		a.feature-home:hover {
			border-color: var(--bs-primary);
			transform: translateY(-2px);
			box-shadow: 0 0.6rem 1.5rem rgba(0, 0, 0, 0.35);
		}
		.feature-home .feature-icon {
			width: 2rem;
			height: 2rem;
			font-size: 0.95rem;
		}
		.feature-home .feature-title {
			margin-bottom: 0.1rem;
		}
		.feature-home .feature-text {
			font-size: 0.8rem;
		}

		.feature-about {
			gap: 0.9rem;
			padding: 0.9rem 1rem;
			background: var(--bs-dark);
			border: 1px solid #4e5d6c;
		}
		a.feature-about {
			transition: border-color 0.15s, background 0.15s;
		}
		a.feature-about:hover {
			border-color: var(--bs-primary);
			background: #243e56;
		}
		.feature-about .feature-icon {
			width: 2.25rem;
			height: 2.25rem;
		}
		.feature-about .feature-title {
			margin-bottom: 0.15rem;
		}
		.feature-about .feature-text {
			font-size: 0.875rem;
		}
		.feature-link {
			display: inline-block;
			margin-top: 0.35rem;
			font-size: 0.875rem;
			color: var(--sf-orange-text);
		}
	`],
})
export class FeatureCardComponent
{

	@Input({required: true}) public feature!: FeatureCardItem;
	@Input() public variant: FeatureCardVariant = 'home';
	@Input() public linkLabel: string | null = null;

}
