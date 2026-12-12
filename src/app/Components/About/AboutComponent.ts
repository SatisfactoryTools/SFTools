import {Component, ChangeDetectionStrategy, effect} from '@angular/core';
import {ActivatedRoute} from '@angular/router';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {faBookOpen, faDesktop, faDiagramProject, faHeart, faPuzzlePiece, faSliders} from '@fortawesome/free-solid-svg-icons';
import {AccountProfileService} from '@src/Model/Auth/AccountProfileService';
import {CommunityLinks} from '@src/Model/CommunityLinks';
import {CreditList} from '@src/Model/About/CreditList';
import {SupporterListService} from '@src/Model/Supporters/SupporterListService';
import {PageFrameComponent} from '@src/Components/Common/PageFrameComponent';
import {FeatureCardComponent} from '@src/Components/Common/FeatureCardComponent';
import {FeatureCardItem} from '@src/Components/Common/FeatureCardItem';
import {AppPlatform} from '@src/Model/Desktop/AppPlatform';

@Component({
	templateUrl: './AboutComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [FaIconComponent, PageFrameComponent, FeatureCardComponent],
	styles: [`
		/* The page text is selectable; links that act as buttons stay app-like. */
		back-link,
		.link-row {
			-webkit-user-select: none;
			user-select: none;
		}
		.about-hero {
			display: flex;
			align-items: center;
			gap: 1rem;
			margin: 1rem 0 1.5rem;
		}
		.about-hero img {
			height: 56px;
			filter: drop-shadow(0 6px 18px rgba(0, 0, 0, 0.45));
		}
		.section-title {
			font-size: 0.8rem;
			font-weight: 600;
			text-transform: uppercase;
			letter-spacing: 0.06em;
			color: var(--sf-muted);
			margin: 1.75rem 0 0.75rem;
		}
		.feature-list {
			display: grid;
			grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
			gap: 0.75rem;
		}
		.credits {
			background: var(--bs-dark);
			border: 1px solid #4e5d6c;
		}
		.credit {
			display: grid;
			grid-template-columns: 11rem minmax(0, 1fr);
			gap: 0.25rem 1rem;
			padding: 0.7rem 1rem;
			border-top: 1px solid rgba(78, 93, 108, 0.6);
		}
		.credit:first-child {
			border-top: 0;
		}
		@media (max-width: 575.98px) {
			.credit {
				grid-template-columns: minmax(0, 1fr);
			}
		}
		.credit-role {
			color: var(--sf-muted);
			font-size: 0.875rem;
		}
		.credit-text {
			margin: 0;
		}
		.link-row {
			display: flex;
			flex-wrap: wrap;
			gap: 0.75rem;
		}
		.link-row a {
			display: inline-flex;
			align-items: center;
			gap: 0.6rem;
			padding: 0.6rem 1rem;
			background: var(--bs-dark);
			border: 1px solid #4e5d6c;
			color: inherit;
			text-decoration: none;
			transition: border-color 0.15s, background 0.15s;
		}
		.link-row a:hover {
			border-color: var(--bs-primary);
			background: rgba(var(--bs-primary-rgb), 0.12);
		}
		.link-row .donation fa-icon {
			color: #e05c8a;
		}
		#supporters {
			scroll-margin-top: 4.5rem;
		}
		.supporter-list {
			list-style: none;
			padding: 0;
			margin: 0;
			display: flex;
			flex-wrap: wrap;
			gap: 0.5rem;
		}
		.supporter-list li {
			display: inline-flex;
			align-items: center;
			gap: 0.45rem;
			padding: 0.3rem 0.75rem;
			background: var(--bs-dark);
			border: 1px solid rgba(232, 184, 63, 0.45);
			overflow-wrap: anywhere;
		}
		.name-list {
			list-style: none;
			padding: 0;
			margin: 0;
			display: flex;
			flex-wrap: wrap;
			gap: 0.5rem;
		}
		.name-list li {
			padding: 0.3rem 0.75rem;
			background: var(--bs-dark);
			border: 1px solid #4e5d6c;
		}
		.supporter-list fa-icon {
			color: #e8b83f;
			font-size: 0.8em;
		}
	`],
})
export class AboutComponent
{

	public readonly faHeart = faHeart;
	public readonly communityLinks = [...CommunityLinks.COMMUNITY, CommunityLinks.STATUS];
	public readonly donationLinks = CommunityLinks.DONATIONS;
	public readonly creditGroups = CreditList.GROUPS;

	public readonly features: FeatureCardItem[];

	public constructor(platform: AppPlatform, protected readonly supporterList: SupporterListService, account: AccountProfileService, route: ActivatedRoute)
	{
		// The home page links to #supporters, which only exists once the list is there - too late for the router.
		let scrolled = route.snapshot.fragment !== 'supporters';
		effect(() => {
			if (!scrolled && supporterList.names().length > 0) {
				scrolled = true;
				setTimeout(() => document.getElementById('supporters')?.scrollIntoView({block: 'start'}));
			}
		});

		// Reloaded when the viewer changes their own entry (e.g. in the thank-you dialog over this page).
		effect(() => {
			account.supporter();
			supporterList.reload();
		});

		this.features = [
			{
				icon: faDiagramProject,
				title: 'Planner',
				text: 'Production plans worked out for you. Edit the graph by hand, add subplans and group plans in folders.',
				link: null,
			},
			{
				icon: faBookOpen,
				title: 'Codex',
				text: 'Browse the items, buildings, recipes and milestones of any game version. Search it from the planner too.',
				link: null,
			},
			{
				icon: faSliders,
				title: 'Custom versions',
				text: 'Make your own game version from a public one. Change recipe and power costs, add mods or load resource nodes from a world seed.',
				link: null,
			},
			{
				icon: faPuzzlePiece,
				title: 'Mods',
				text: 'New or changed items, recipes and buildings. Share them or keep them private.',
				link: null,
			},
		];
		if (!platform.desktop && platform.desktopAppPublic) {
			this.features.push({
				icon: faDesktop,
				title: 'Desktop app',
				text: 'The planner as an app for Windows, Linux and macOS. Works offline and keeps your plans in files.',
				link: ['/settings', 'desktop'],
			});
		}
	}

}
