import {Component, ChangeDetectionStrategy} from '@angular/core';
import {RouterLink} from '@angular/router';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {faBookOpen, faCircleInfo, faCircleQuestion, faDesktop, faDiagramProject, faHeart, faMap, faPlay, faPlus, faPuzzlePiece, faRightFromBracket, faSliders} from '@fortawesome/free-solid-svg-icons';
import {ServerStatusLinkComponent} from '@src/Components/Common/ServerStatusLinkComponent';
import {OAuthProviderButtonsComponent} from '@src/Components/Auth/OAuthProviderButtonsComponent';
import {SupporterTickerComponent} from '@src/Components/Supporters/SupporterTickerComponent';
import {InfoNoteComponent} from '@src/Components/Common/InfoNoteComponent';
import {FeatureCardComponent} from '@src/Components/Common/FeatureCardComponent';
import {FeatureCardItem} from '@src/Components/Common/FeatureCardItem';
import {VersionCardComponent} from '@src/Components/Home/VersionCardComponent';
import {Plural} from '@src/Model/Plural';
import {Version} from '@src/Model/API/Schema/Version';
import {AccountProfileService} from '@src/Model/Auth/AccountProfileService';
import {AuthService} from '@src/Model/Auth/AuthService';
import {LogoutService} from '@src/Model/Auth/LogoutService';
import {SignInPromptService} from '@src/Model/Auth/SignInPromptService';
import {CommunityLinks} from '@src/Model/CommunityLinks';
import {VersionManager} from '@src/Model/Data/VersionManager';
import {MapTopic} from '@src/Model/Map/MapTopic';
import {ModCatalogService} from '@src/Model/Mods/ModCatalogService';
import {ModCatalogEntry} from '@src/Model/API/Schema/Mods/ModCatalogEntry';
import {MapTopicCatalog} from '@src/Model/Map/MapTopicCatalog';
import {AppPlatform} from '@src/Model/Desktop/AppPlatform';
import {PlanCountsService} from '@src/Model/Planner/PlanCountsService';
import {PlannerLocationService} from '@src/Model/Planner/PlannerLocationService';
import {HelpButtonComponent} from '@src/Components/Help/HelpButtonComponent';

@Component({
	templateUrl: './HomeComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [RouterLink, FaIconComponent, OAuthProviderButtonsComponent, InfoNoteComponent, HelpButtonComponent, SupporterTickerComponent, VersionCardComponent, FeatureCardComponent, ServerStatusLinkComponent],
	styles: [`
		:host {
			display: block;
			position: relative;
			/* Bleed past the content container's gutter so the backdrop spans the page. */
			margin: 0 calc(var(--bs-gutter-x, 1.5rem) * -0.5);
			padding: 0 calc(var(--bs-gutter-x, 1.5rem) * 0.5);
			overflow: hidden;
		}
		:host::before {
			content: '';
			position: absolute;
			inset: 0 0 auto 0;
			height: 640px;
			pointer-events: none;
			background:
				repeating-linear-gradient(0deg, rgba(255, 255, 255, 0.035) 0 1px, transparent 1px 36px),
				repeating-linear-gradient(90deg, rgba(255, 255, 255, 0.035) 0 1px, transparent 1px 36px);
			mask-image: linear-gradient(to bottom, rgba(0, 0, 0, 1), rgba(0, 0, 0, 0));
			-webkit-mask-image: linear-gradient(to bottom, rgba(0, 0, 0, 1), rgba(0, 0, 0, 0));
		}
		.home {
			position: relative;
			max-width: 1080px;
			margin: 0 auto;
			padding: 2.5rem 0 4rem;
			display: flex;
			flex-direction: column;
			gap: 2.75rem;
		}

		.hero {
			display: grid;
			grid-template-columns: minmax(0, 1fr);
			gap: 2rem;
			/* Top-aligned on purpose: the side card changes height (dismissing the sign-in panel) and the copy must not jump with it. */
			align-items: start;
		}
		@media (min-width: 900px) {
			.hero.with-side {
				grid-template-columns: minmax(0, 1fr) 360px;
			}
		}
		.hero-brand {
			display: flex;
			align-items: center;
			gap: 0.75rem;
			margin-bottom: 1.25rem;
		}
		.hero-brand img {
			height: 56px;
			max-width: 100%;
			filter: drop-shadow(0 6px 18px rgba(0, 0, 0, 0.45));
		}
		@media (max-width: 480px) {
			.hero-brand {
				flex-wrap: wrap;
				gap: 0.5rem;
			}
			.hero-brand img {
				height: 40px;
			}
		}
		.hero-title {
			font-size: clamp(1.75rem, 3.5vw, 2.5rem);
			font-weight: 700;
			line-height: 1.15;
			margin-bottom: 0.75rem;
		}
		.hero-lead {
			font-size: 1.1rem;
			color: #c5d0db;
			max-width: 34rem;
			margin-bottom: 1.5rem;
		}
		.hero-actions {
			display: grid;
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: 0.75rem;
			max-width: 42rem;
		}
		/* An odd count (no desktop-app button inside the app itself): the main button gets its own row. */
		.hero-actions > :first-child:nth-last-child(odd) {
			grid-column: 1 / -1;
		}
		.hero-actions .btn-lg {
			display: inline-flex;
			align-items: center;
			gap: 0.6rem;
			padding: 0.65rem 1.4rem;
			text-align: left;
		}
		@media (max-width: 575.98px) {
			.hero-cta {
				width: 100%;
			}
			.hero-actions {
				grid-template-columns: minmax(0, 1fr);
			}
			.hero-actions .btn-lg {
				justify-content: center;
				text-align: center;
			}
		}
		.hero-actions .btn-outline-light {
			--bs-btn-color: #fff;
			--bs-btn-border-color: rgba(255, 255, 255, 0.5);
			--bs-btn-hover-color: #fff;
			--bs-btn-hover-bg: rgba(255, 255, 255, 0.12);
			--bs-btn-hover-border-color: rgba(255, 255, 255, 0.8);
		}
		.hero-sub {
			display: block;
			font-size: 0.75rem;
			opacity: 0.8;
			font-weight: 400;
		}
		.hero-links {
			display: flex;
			flex-wrap: wrap;
			align-items: center;
			gap: 0.5rem;
			margin-top: 1rem;
			font-size: 0.9rem;
		}
		.hero-links a {
			display: inline-flex;
			align-items: center;
			gap: 0.4rem;
			padding: 0.3rem 0.75rem;
			color: #dfe5ec;
			text-decoration: none;
			background: rgba(255, 255, 255, 0.05);
			border: 1px solid rgba(255, 255, 255, 0.25);
			transition: border-color 0.15s, background 0.15s;
		}
		.hero-links a:hover {
			color: #fff;
			border-color: var(--bs-primary);
			background: rgba(var(--bs-primary-rgb), 0.15);
		}
		.hero-links fa-icon {
			color: var(--bs-primary);
		}
		.hero-cta {
			display: grid;
			gap: 0.75rem;
			width: fit-content;
			max-width: 100%;
		}
		/* Width 0 + min-width 100%: the box takes the buttons' width and never widens the column itself. */
		.hero-support {
			display: flex;
			align-items: center;
			gap: 0.75rem;
			width: 0;
			min-width: 100%;
			padding: 0.5rem 0.9rem 0.5rem 0.75rem;
			background: rgba(232, 184, 63, 0.07);
			border: 1px solid rgba(232, 184, 63, 0.25);
			border-left: 3px solid #e8b83f;
		}
		.hero-support-icon {
			color: #e8b83f;
			font-size: 1.25rem;
			flex-shrink: 0;
		}
		.hero-support-text {
			display: flex;
			flex-direction: column;
			gap: 0.15rem;
			flex: 1 1 auto;
			min-width: 0;
		}
		.hero-donate {
			display: inline-flex;
			align-items: center;
			gap: 0.35rem;
			flex-wrap: wrap;
		}
		.hero-support-text {
			font-size: 0.9rem;
			color: #c5d0db;
		}
		.hero-donate a {
			color: #f7d08a;
			text-decoration: none;
		}
		.hero-donate a:hover {
			text-decoration: underline;
		}
		.side-note {
			font-size: 0.8rem;
		}

		.side-card {
			box-shadow: 0 1rem 3rem rgba(0, 0, 0, 0.35);
		}
		.side-card .card-header {
			padding: 0.75rem 1.25rem;
		}
		.side-card .card-body {
			padding: 1rem 1.25rem 1.25rem;
		}
		.side-card .card-footer {
			padding: 0.5rem 1.25rem;
		}
		.welcome-avatar {
			width: 40px;
			height: 40px;
			border-radius: 50%;
			object-fit: cover;
			flex-shrink: 0;
		}
		.quick-links {
			display: flex;
			flex-direction: column;
			gap: 0.35rem;
		}
		.quick-links a {
			display: flex;
			align-items: center;
			gap: 0.6rem;
			padding: 0.5rem 0.75rem;
			color: inherit;
			text-decoration: none;
			background: rgba(255, 255, 255, 0.04);
			border: 1px solid rgba(78, 93, 108, 0.6);
			transition: border-color 0.15s, background 0.15s;
		}
		.quick-links a:hover {
			background: rgba(var(--bs-primary-rgb), 0.12);
			border-color: var(--bs-primary);
		}

		.features {
			display: grid;
			grid-template-columns: minmax(0, 1fr);
			gap: 0.75rem;
		}
		@media (min-width: 520px) {
			.features {
				grid-template-columns: repeat(2, minmax(0, 1fr));
			}
		}
		@media (min-width: 860px) {
			.features {
				grid-template-columns: repeat(3, minmax(0, 1fr));
			}
		}
		.mods-strip {
			padding: 0.9rem 1.1rem;
			background: rgba(var(--bs-dark-rgb), 0.7);
			border: 1px solid rgba(78, 93, 108, 0.7);
			border-left: 4px solid #9c27b0;
		}
		.mods-strip-head {
			display: flex;
			flex-wrap: wrap;
			align-items: center;
			gap: 0.75rem 1rem;
		}
		.mods-strip-icon {
			color: var(--bs-primary);
			font-size: 1.4rem;
		}
		.mods-strip-text {
			flex: 1 1 16rem;
			min-width: 0;
		}
		.mods-strip-title {
			font-weight: 600;
			font-size: 1.1rem;
		}
		.mods-strip-lead {
			font-size: 0.875rem;
			color: #9fb0c0;
		}
		.mods-strip-actions {
			display: flex;
			flex-wrap: wrap;
			gap: 0.5rem;
		}
		.mods-strip-actions .btn-outline-light {
			--bs-btn-border-color: rgba(255, 255, 255, 0.5);
		}
		.mods-strip-list {
			display: flex;
			flex-wrap: wrap;
			gap: 0.4rem;
			margin-top: 0.75rem;
		}
		.mod-chip {
			display: inline-flex;
			align-items: center;
			gap: 0.4rem;
			padding: 0.2rem 0.6rem 0.2rem 0.25rem;
			font-size: 0.85rem;
			color: inherit;
			text-decoration: none;
			background: rgba(255, 255, 255, 0.04);
			border: 1px solid rgba(78, 93, 108, 0.6);
			transition: border-color 0.15s, background 0.15s;
		}
		.mod-chip img {
			width: 22px;
			height: 22px;
			object-fit: cover;
		}
		.mod-chip-more {
			padding-left: 0.6rem;
			color: #9fb0c0;
		}
		.mod-chip:hover {
			background: rgba(var(--bs-primary-rgb), 0.12);
			border-color: var(--bs-primary);
		}

		.map-promo {
			display: grid;
			grid-template-columns: minmax(0, 1fr);
			gap: 1.25rem;
		}
		@media (min-width: 768px) {
			.map-promo {
				grid-template-columns: 340px minmax(0, 1fr);
				align-items: start;
			}
		}
		.map-promo-image {
			display: block;
			background: var(--bs-dark);
			border: 1px solid rgba(78, 93, 108, 0.7);
			transition: border-color 0.15s;
		}
		.map-promo-image:hover {
			border-color: var(--bs-primary);
		}
		.map-promo-image img {
			display: block;
			width: 100%;
			height: auto;
			aspect-ratio: 1;
		}
		/* A full-width square would push the text a whole screen down. */
		@media (max-width: 767.98px) {
			.map-promo-image img {
				aspect-ratio: 16 / 9;
				object-fit: cover;
			}
		}
		.map-promo-lead {
			color: #c5d0db;
			margin-bottom: 1rem;
		}
		.map-topic-title {
			font-size: 0.75rem;
			font-weight: 600;
			text-transform: uppercase;
			letter-spacing: 0.04em;
			color: #9fb0c0;
			margin-bottom: 0.35rem;
		}
		.map-topics {
			display: flex;
			flex-wrap: wrap;
			gap: 0.4rem;
			margin-bottom: 1rem;
		}
		.map-topics a {
			padding: 0.2rem 0.6rem;
			font-size: 0.85rem;
			color: inherit;
			text-decoration: none;
			background: rgba(255, 255, 255, 0.04);
			border: 1px solid rgba(78, 93, 108, 0.6);
			transition: border-color 0.15s, background 0.15s;
		}
		.map-topics a:hover {
			background: rgba(var(--bs-primary-rgb), 0.12);
			border-color: var(--bs-primary);
		}

		.section-head {
			position: relative;
			display: flex;
			flex-wrap: wrap;
			align-items: flex-end;
			justify-content: space-between;
			gap: 0.5rem 1rem;
			padding-bottom: 0.6rem;
			margin-bottom: 1rem;
			border-bottom: 1px solid rgba(255, 255, 255, 0.1);
		}
		.section-head::after {
			content: '';
			position: absolute;
			left: 0;
			bottom: -1px;
			width: 3rem;
			height: 2px;
			background: var(--bs-primary);
		}
		.section-head h2 {
			font-size: 1.35rem;
			font-weight: 600;
			margin: 0;
		}
		.section-head p {
			margin: 0;
			font-size: 0.9rem;
			color: #9fb0c0;
		}
		.version-grid {
			display: grid;
			grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
			gap: 0.75rem;
		}
		.version-card-new {
			position: relative;
			display: flex;
			align-items: center;
			justify-content: center;
			gap: 0.75rem;
			min-height: 84px;
			padding: 0.85rem 1rem;
			background: transparent;
			border: 1px dashed #4e5d6c;
			border-left-color: var(--bs-primary);
			color: #9fb0c0;
			text-decoration: none;
			transition: border-color 0.15s, transform 0.15s, box-shadow 0.15s;
		}
		.version-card-new:hover {
			border-color: var(--bs-primary);
			transform: translateY(-2px);
			box-shadow: 0 0.6rem 1.5rem rgba(0, 0, 0, 0.4);
			color: #fff;
			background: rgba(var(--bs-primary-rgb), 0.08);
		}
		.version-card-new .new-hint {
			display: block;
			font-size: 0.78rem;
			color: #7f90a0;
			font-weight: 400;
		}

	`],
})
export class HomeComponent
{

	private static readonly MOD_PREVIEW_COUNT = 8;

	public readonly faPlay = faPlay;
	public readonly faPuzzlePiece = faPuzzlePiece;
	public readonly faPlus = faPlus;
	public readonly faMap = faMap;
	public readonly faSliders = faSliders;
	public readonly faCircleInfo = faCircleInfo;
	public readonly faCircleQuestion = faCircleQuestion;
	public readonly faDesktop = faDesktop;
	public readonly faHeart = faHeart;
	public readonly faRightFromBracket = faRightFromBracket;
	public readonly communityLinks = CommunityLinks.COMMUNITY;
	public readonly donationLinks = CommunityLinks.DONATIONS;

	public readonly desktopAppLink: boolean;

	public constructor(
		protected readonly versionManager: VersionManager,
		protected readonly auth: AuthService,
		protected readonly signInPrompt: SignInPromptService,
		protected readonly account: AccountProfileService,
		private readonly planCounts: PlanCountsService,
		private readonly logoutService: LogoutService,
		private readonly plannerLocation: PlannerLocationService,
		platform: AppPlatform,
		private readonly modCatalog: ModCatalogService,
	)
	{
		this.desktopAppLink = !platform.desktop && platform.desktopAppPublic;
		this.planCounts.refresh();
		this.modCatalog.load();
	}

	public get publicVersions(): Version[]
	{
		return this.versionManager.versions().filter(version => !version.custom);
	}

	public get customVersions(): Version[]
	{
		return this.versionManager.versions().filter(version => version.custom);
	}

	public get versionsFailed(): boolean
	{
		return this.versionManager.versionsResource.error() !== undefined;
	}

	public get versionsLoading(): boolean
	{
		return this.versionManager.versionsResource.isLoading();
	}

	public retryVersions(): void
	{
		this.versionManager.versionsResource.reload();
	}

	public get featuredVersion(): Version | null
	{
		const publics = this.publicVersions;
		return publics.find(version => version.official && !version.experimental)
			?? publics.find(version => !version.experimental)
			?? publics[0]
			?? null;
	}

	public get lastVisitedVersion(): Version | null
	{
		const location = this.plannerLocation.location();
		return location === null ? null : this.versionManager.findByUrlSlug(location.versionSlug);
	}

	public get continueLink(): string[] | null
	{
		const location = this.plannerLocation.location();
		const version = this.lastVisitedVersion;
		if (location === null || version === null) {
			return null;
		}
		const link = ['/', this.versionManager.urlSlug(version), 'planner'];
		if (location.planId !== null) {
			link.push(location.planId);
		}
		return link;
	}

	public plannerLink(version: Version): string[]
	{
		return ['/', this.versionManager.urlSlug(version), 'planner'];
	}

	public mapLink(version: Version, topic: MapTopic | null = null): string[]
	{
		const link = ['/', this.versionManager.urlSlug(version), 'map'];
		return topic === null ? link : [...link, topic.slug];
	}

	public readonly collectibleTopics = MapTopicCatalog.collectibles();
	public readonly resourceTopics = MapTopicCatalog.resources();

	public get features(): FeatureCardItem[]
	{
		const featured = this.featuredVersion;
		const slug = featured === null ? null : this.versionManager.urlSlug(featured);
		return [
			{
				icon: faDiagramProject,
				title: 'Planner',
				text: 'Enter what you want to make and get the whole production chain. Then change anything by hand.',
				link: slug === null ? null : ['/', slug, 'planner'],
			},
			{
				icon: faBookOpen,
				title: 'Codex',
				text: 'Look up any item, recipe, building or milestone.',
				link: slug === null ? null : ['/', slug, 'codex'],
			},
			{
				icon: faMap,
				title: 'Map',
				text: 'Every resource node, collectible and creature in the world. Load your save to see what you have collected.',
				link: slug === null ? null : ['/', slug, 'map'],
			},
			{
				icon: faSliders,
				title: 'Custom versions',
				text: 'Change recipe and power costs or resource nodes, or add mods.',
				link: ['/create-version'],
			},
			{
				icon: faPuzzlePiece,
				title: 'Mods',
				text: this.modsFeatureText,
				link: ['/supported-mods'],
			},
			...(this.desktopAppLink ? [{
				icon: faDesktop,
				title: 'Desktop app',
				text: 'The planner as an app for Windows, Linux and macOS. Works offline and saves plans as files.',
				link: ['/settings', 'desktop'],
			}] : []),
		];
	}

	private get supportedModCount(): number | null
	{
		const entries = this.modCatalog.entries();
		return entries === null || entries.length === 0 ? null : entries.length;
	}

	public get modsHeadline(): string
	{
		const count = this.supportedModCount;
		return count === null ? 'Mods are supported' : `${Plural.count(count, 'mod')} supported`;
	}

	public get modPreview(): ModCatalogEntry[]
	{
		return (this.modCatalog.entries() ?? []).slice(0, HomeComponent.MOD_PREVIEW_COUNT);
	}

	public get moreModCount(): number
	{
		return Math.max(0, (this.modCatalog.entries()?.length ?? 0) - HomeComponent.MOD_PREVIEW_COUNT);
	}

	private get modsFeatureText(): string
	{
		const count = this.supportedModCount;
		const supported = count === null ? 'Supported mods' : `${count} supported ${Plural.word(count, 'mod')}`;
		return `${supported}, ready to add to a custom version. Suggest the one you want next.`;
	}

	public logout(): void
	{
		this.logoutService.logout();
	}

}
