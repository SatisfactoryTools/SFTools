import {AfterViewInit, Component, ChangeDetectionStrategy, ElementRef, OnDestroy, Signal, ViewChild, computed, effect, signal, untracked} from '@angular/core';
import {NavigationEnd, Router, RouterLink, RouterLinkActive} from '@angular/router';
import {Subscription} from 'rxjs';
import {filter, map} from 'rxjs/operators';
import {toSignal} from '@angular/core/rxjs-interop';
import {BsDropdownModule} from 'ngx-bootstrap/dropdown';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {faCircleQuestion, faDiagramProject, faGear, faMagnifyingGlass} from '@fortawesome/free-solid-svg-icons';
import {CollapseModule} from 'ngx-bootstrap/collapse';
import {NavbarVersionSwitcherComponent} from '@src/Components/Root/NavbarVersionSwitcherComponent';
import {NavbarSearchComponent} from '@src/Components/Root/NavbarSearchComponent';
import {MobileSearchComponent} from '@src/Components/Root/MobileSearchComponent';
import {NavbarCommunityLinksComponent} from '@src/Components/Root/NavbarCommunityLinksComponent';
import {NavbarUserDropdownComponent} from '@src/Components/Root/NavbarUserDropdownComponent';
import {AppTooltipDirective} from '@src/Components/Common/AppTooltipDirective';
import {AccountProfileService} from '@src/Model/Auth/AccountProfileService';
import {VersionManager} from '@src/Model/Data/VersionManager';
import {HelpManager} from '@src/Model/Help/HelpManager';
import {HotkeyRegistration} from '@src/Model/Hotkeys/HotkeyRegistration';
import {HotkeyService} from '@src/Model/Hotkeys/HotkeyService';
import {BackToPlannerResolver} from '@src/Model/Planner/BackToPlannerResolver';
import {PlannerLocationService} from '@src/Model/Planner/PlannerLocationService';
import {ShortcutSheetService} from '@src/Components/Hotkeys/ShortcutSheetService';
import {NavbarSectionLink} from '@src/Components/Root/NavbarSectionLink';
import {PlannerLayoutModeService} from '@src/Components/Planner/Panel/PlannerLayoutModeService';

@Component({
	selector: 'navbar',
	templateUrl: './NavbarComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [
		RouterLink,
		RouterLinkActive,
		FaIconComponent,
		CollapseModule,
		BsDropdownModule,
		NavbarVersionSwitcherComponent,
		NavbarSearchComponent,
		MobileSearchComponent,
		NavbarUserDropdownComponent,
		NavbarCommunityLinksComponent,
		AppTooltipDirective,
	],
	styles: `
		/* Gold kept dark enough for white text (4.5:1 at the lightest stop). */
		.navbar-supporter {
			background: linear-gradient(100deg, #8a5d0e 0%, #966c15 45%, #946e1c 70%, #876010 100%);
		}
		.navbar {
			--bs-navbar-color: #fff;
			--bs-navbar-hover-color: #fff;
			--bs-navbar-active-color: #fff;
		}
		@media (min-width: 992px) {
			.navbar-nav .nav-link:hover {
				text-decoration: underline;
				text-underline-offset: 6px;
			}
			.navbar-nav .nav-link.active {
				text-decoration: underline;
				text-decoration-thickness: 2px;
				text-underline-offset: 6px;
			}
		}
		.navbar-shortcut,
		.navbar-toggler {
			--bs-btn-color: #fff;
			--bs-btn-border-color: rgba(255, 255, 255, 0.45);
			--bs-btn-hover-color: #fff;
			--bs-btn-hover-bg: rgba(255, 255, 255, 0.15);
			--bs-btn-hover-border-color: rgba(255, 255, 255, 0.7);
			--bs-btn-active-color: #fff;
			--bs-btn-active-bg: rgba(255, 255, 255, 0.25);
			--bs-btn-active-border-color: rgba(255, 255, 255, 0.7);
			border-color: rgba(255, 255, 255, 0.45);
		}
		.navbar-shortcut {
			padding: 0.3rem 0.6rem;
		}
		@media (max-width: 419.98px) {
			.shortcut-label { display: none; }
		}
		@media (max-width: 359.98px) {
			.brand-full { display: none; }
		}
		@media (min-width: 360px) {
			.brand-mark { display: none; }
		}
		@media (min-width: 992px) {
			.navbar-collapse {
				min-width: 0;
			}

			.navbar-nav {
				flex-shrink: 0;
			}

			navbar-search {
				flex: 0 1 420px;
				min-width: 0;
				margin-left: auto;
				margin-right: 1.25rem;
			}
		}
		@media (min-width: 1200px) {
			navbar-search {
				flex-basis: 500px;
			}
		}
		.dropdown-item kbd {
			font-family: inherit;
			font-size: 0.75rem;
			padding: 0.1rem 0.35rem;
			background: #1b2631;
			border: 1px solid #3a4958;
			color: #dfe5ec;
		}
		.navbar-scrim {
			position: fixed;
			inset: 0;
			background: rgba(0, 0, 0, 0.55);
			z-index: 1029;
		}
	`,
})
export class NavbarComponent implements AfterViewInit, OnDestroy
{

	public readonly faGear = faGear;
	public readonly faDiagramProject = faDiagramProject;
	public readonly faMagnifyingGlass = faMagnifyingGlass;
	public readonly faCircleQuestion = faCircleQuestion;

	/** Bootstrap's lg breakpoint: below it the navbar is folded into the menu. */
	private static readonly WIDE_SCREEN = 992;

	@ViewChild('search') private search: NavbarSearchComponent | undefined;

	@ViewChild('mobileSearch') private mobileSearch: MobileSearchComponent | undefined;

	@ViewChild('navbar') private navbar!: ElementRef<HTMLElement>;

	@ViewChild('menu') private menu!: ElementRef<HTMLElement>;

	private resizeObserver: ResizeObserver | null = null;

	public collapsed = true;

	private readonly wideQuery = window.matchMedia(`(min-width: ${NavbarComponent.WIDE_SCREEN}px)`);
	private readonly wideSignal = signal(this.wideQuery.matches);
	/** ngx-bootstrap's collapse marks the menu aria-hidden while folded, but CSS shows it unfolded on wide screens anyway. */
	public readonly wide: Signal<boolean> = this.wideSignal.asReadonly();
	private readonly wideListener = (event: MediaQueryListEvent) => this.wideSignal.set(event.matches);

	/** The navbar sits on every page, so it is where the app-wide hotkeys live. */
	private readonly hotkeyRegistrations: HotkeyRegistration[];

	private readonly subscription: Subscription;

	public readonly backToPlannerLink = computed(() => this.backToPlanner.link());

	private readonly currentUrl: Signal<string>;

	/** Planner · Codex · Map inside a version; elsewhere just the way back to the last planner. */
	public readonly sectionLinks: Signal<NavbarSectionLink[] | null> = computed(() => {
		const version = this.versionManager.activeVersion();
		const location = this.plannerLocation.location();
		if (version === null) {
			if (location === null || this.versionManager.findByUrlSlug(location.versionSlug) === null) {
				return null;
			}
			const commands = ['/', location.versionSlug, 'planner'];
			if (location.planId !== null) {
				commands.push(location.planId);
			}
			return [{label: 'Planner', commands, active: false}];
		}
		const slug = this.versionManager.urlSlug(version);
		const planner = ['/', slug, 'planner'];
		if (location !== null && location.versionSlug === slug && location.planId !== null) {
			planner.push(location.planId);
		}
		return [
			{label: 'Planner', commands: planner, active: this.isOn(`/${slug}/planner`)},
			{label: 'Codex', commands: ['/', slug, 'codex'], active: this.isOn(`/${slug}/codex`)},
			{label: 'Map', commands: ['/', slug, 'map'], active: this.isOn(`/${slug}/map`)},
		];
	});

	public readonly onHelp = computed(() => this.isOn('/help'));

	public readonly shortcutsKey = computed(() => this.hotkeys.label('app.shortcuts'));

	public ngAfterViewInit(): void
	{
		this.resizeObserver = new ResizeObserver(() => this.publishHeight());
		this.resizeObserver.observe(this.navbar.nativeElement);
		this.resizeObserver.observe(this.menu.nativeElement);
		this.publishHeight();
	}

	/**
	 * The page below is offset by this rather than a fixed 56px: OS-level text
	 * scaling (Windows "Text size") grows the navbar and it would cover the top
	 * of the page. The unfolded mobile menu is left out so it overlays the page
	 * instead of pushing it down.
	 */
	private publishHeight(): void
	{
		// Hidden, or shown over the planner from its own ≡: the planner keeps the full height either way.
		if (this.layoutMode.navbarHidden()) {
			document.documentElement.style.setProperty('--navbar-height', '0px');
			return;
		}
		let height = this.navbar.nativeElement.getBoundingClientRect().height;
		if (window.innerWidth < NavbarComponent.WIDE_SCREEN) {
			height -= this.menu.nativeElement.getBoundingClientRect().height;
		}
		document.documentElement.style.setProperty('--navbar-height', `${Math.round(height)}px`);
	}

	public ngOnDestroy(): void
	{
		this.resizeObserver?.disconnect();
		this.wideQuery.removeEventListener('change', this.wideListener);
		this.hotkeyRegistrations.forEach(registration => registration.unregister());
		this.subscription.unsubscribe();
	}

	private isOn(path: string): boolean
	{
		const url = this.currentUrl();
		return url === path || ['/', '?', '#'].some(separator => url.startsWith(path + separator));
	}

	public toggleMenu(): void
	{
		this.collapsed = !this.collapsed;
		if (this.collapsed) {
			this.layoutMode.closeSiteMenu();
		}
	}

	public closeSiteMenu(): void
	{
		this.collapsed = true;
		this.layoutMode.closeSiteMenu();
	}

	/** Already on a settings page? Leave it alone - re-entering would throw the open section away. */
	private openSettings(): void
	{
		if (!this.router.url.startsWith('/settings')) {
			void this.router.navigate(['/settings']);
		}
	}

	private goBackToPlanner(): void
	{
		const link = this.backToPlannerLink();
		if (link) {
			void this.router.navigate(link);
		}
	}

	/** The menu is left alone either way - unfolding it on a wide screen made the whole navbar grow and snap back. */
	public openSearch(): void
	{
		if (window.innerWidth < NavbarComponent.WIDE_SCREEN) {
			this.mobileSearch?.show();
			return;
		}
		this.search?.focus();
	}

	/** No articles loaded (yet, or the API is down): a link to an empty help page would be a dead end. */
	protected readonly helpAvailable = computed(() => this.help.hasArticles());

	public constructor(
		protected readonly account: AccountProfileService,
		protected readonly versionManager: VersionManager,
		private readonly help: HelpManager,
		private readonly backToPlanner: BackToPlannerResolver,
		private readonly plannerLocation: PlannerLocationService,
		private readonly hotkeys: HotkeyService,
		private readonly router: Router,
		protected readonly layoutMode: PlannerLayoutModeService,
		protected readonly shortcutSheet: ShortcutSheetService,
	)
	{
		this.currentUrl = toSignal(
			router.events.pipe(filter(event => event instanceof NavigationEnd), map(() => router.url)),
			{initialValue: router.url},
		);
		this.hotkeyRegistrations = [
			hotkeys.register('app.search', () => this.openSearch()),
			hotkeys.register('app.searchSlash', () => this.openSearch()),
			hotkeys.register('app.searchAlt', () => this.openSearch()),
			hotkeys.register('app.shortcuts', () => this.shortcutSheet.toggle()),
			// The page's own back link takes this over where there is one
			// (see BackLinkComponent); this covers the pages without one.
			hotkeys.register('app.back', () => this.goBackToPlanner()),
			hotkeys.register('app.settings', () => this.openSettings()),
			hotkeys.register('app.home', () => void this.router.navigate(['/'])),
		];
		// Picking a destination from the expanded mobile menu closes it - the
		// menu would otherwise stay open over the new page.
		this.subscription = router.events
			.pipe(filter(event => event instanceof NavigationEnd))
			.subscribe(() => this.closeSiteMenu());
		this.wideQuery.addEventListener('change', this.wideListener);
		effect(() => {
			this.layoutMode.navbarHidden();
			if (this.layoutMode.siteMenuOpen()) {
				this.collapsed = false;
			}
			untracked(() => {
				if (this.navbar) {
					this.publishHeight();
				}
			});
		});
	}

}
