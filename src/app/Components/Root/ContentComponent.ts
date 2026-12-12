import {Component, ChangeDetectionStrategy, ElementRef, OnDestroy, Signal, ViewChild, signal} from '@angular/core';
import {NavigationCancel, NavigationEnd, NavigationError, NavigationStart, Router, RouterOutlet} from '@angular/router';
import {Subscription} from 'rxjs';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {faXmark} from '@fortawesome/free-solid-svg-icons';
import {SupporterWelcomeDialogComponent} from '@src/Components/Supporters/SupporterWelcomeDialogComponent';
import {ShortcutSheetComponent} from '@src/Components/Hotkeys/ShortcutSheetComponent';
import {NavbarComponent} from '@src/Components/Root/NavbarComponent';
import {StorageWarningComponent} from '@src/Components/Root/StorageWarningComponent';
import {PlanConflictDialogComponent} from '@src/Components/Planner/Sync/PlanConflictDialogComponent';
import {SettingsConflictDialogComponent} from '@src/Components/Settings/SettingsConflictDialogComponent';
import {ServerStatusService} from '@src/Model/API/ServerStatusService';
import {HelpManager} from '@src/Model/Help/HelpManager';
import {NotificationService} from '@src/Model/NotificationService';
import {PlanChangeWatcher} from '@src/Model/Planner/PlanChangeWatcher';
import {UnsavedChangesGuard} from '@src/Model/Storage/UnsavedChangesGuard';

@Component({
	templateUrl: './ContentComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	styles: `
		.skip-link:focus {
			position: fixed;
			top: 0.5rem;
			left: 0.5rem;
			z-index: 2000;
			padding: 0.5rem 1rem;
			background: var(--bs-body-bg);
			color: var(--bs-body-color);
			border: 2px solid #f0ad4e;
		}
		/* The whole page would get the focus ring after the skip link moves focus here. */
		main:focus, main:focus-visible {
			outline: 0 !important;
		}
		.page-progress {
			position: fixed;
			top: var(--navbar-height, 56px);
			left: 0;
			right: 0;
			height: 3px;
			z-index: 1031;
			overflow: hidden;
			pointer-events: none;
		}
		.page-progress::before {
			content: '';
			position: absolute;
			inset: 0 auto 0 0;
			width: 30%;
			background: var(--sf-orange-text);
			animation: page-progress 1.2s ease-in-out infinite;
		}
		@keyframes page-progress {
			from { transform: translateX(-100%); }
			to { transform: translateX(340%); }
		}
		@media (prefers-reduced-motion: reduce) {
			.page-progress::before {
				width: 100%;
				animation: none;
				opacity: 0.6;
			}
		}
	`,
	imports: [
		FaIconComponent,
		RouterOutlet,
		NavbarComponent,
		StorageWarningComponent,
		PlanConflictDialogComponent,
		SettingsConflictDialogComponent,
		SupporterWelcomeDialogComponent,
		ShortcutSheetComponent,
	],
})
export class ContentComponent implements OnDestroy
{

	public readonly faXmark = faXmark;

	/** Quick page changes don't flash the bar. */
	private static readonly PROGRESS_DELAY_MS = 250;

	@ViewChild('main', {static: true}) private main!: ElementRef<HTMLElement>;

	/** Opening a page for the first time can wait for its code to download, and a version page for its data. */
	private readonly navigatingSignal = signal(false);
	public readonly navigating: Signal<boolean> = this.navigatingSignal.asReadonly();

	private progressTimer: ReturnType<typeof setTimeout> | null = null;
	private readonly routerEvents: Subscription;

	public constructor(
		public readonly notifications: NotificationService,
		public readonly serverStatus: ServerStatusService,
		// Injected for its side effect: the help index loads once here, so search and the question-mark buttons can read it synchronously.
		help: HelpManager,
		planChanges: PlanChangeWatcher,
		unsavedChanges: UnsavedChangesGuard,
		router: Router,
	)
	{
		planChanges.start();
		unsavedChanges.start();
		this.routerEvents = router.events.subscribe(event => {
			if (event instanceof NavigationStart) {
				this.clearProgressTimer();
				this.progressTimer = setTimeout(() => this.navigatingSignal.set(true), ContentComponent.PROGRESS_DELAY_MS);
			} else if (event instanceof NavigationEnd || event instanceof NavigationCancel || event instanceof NavigationError) {
				this.clearProgressTimer();
				this.navigatingSignal.set(false);
			}
		});
	}

	public ngOnDestroy(): void
	{
		this.clearProgressTimer();
		this.routerEvents.unsubscribe();
	}

	/**
	 * A plain #fragment link would go through the router and change the URL. The tabindex is only there while focused:
	 * a lasting one would make every click on empty page space focus <main>, and the planner reads a focused body as "canvas focused".
	 */
	public skipToContent(event: MouseEvent): void
	{
		event.preventDefault();
		const main = this.main.nativeElement;
		main.setAttribute('tabindex', '-1');
		main.addEventListener('blur', () => main.removeAttribute('tabindex'), {once: true});
		main.focus();
	}

	private clearProgressTimer(): void
	{
		if (this.progressTimer !== null) {
			clearTimeout(this.progressTimer);
			this.progressTimer = null;
		}
	}

}
