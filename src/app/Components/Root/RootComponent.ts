import {Component, ChangeDetectionStrategy, HostListener, Signal, signal} from '@angular/core';
import {RouterOutlet} from '@angular/router';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {faPlugCircleXmark, faXmark} from '@fortawesome/free-solid-svg-icons';
import {ConfirmDialogComponent} from '@src/Components/Common/ConfirmDialogComponent';
import {PageLoaderComponent} from '@src/Components/Common/PageLoaderComponent';
import {ServerStatusLinkComponent} from '@src/Components/Common/ServerStatusLinkComponent';
import {HelpImageViewerComponent} from '@src/Components/Help/HelpImageViewerComponent';
import {DesktopUpdateBannerComponent} from '@src/Components/Root/DesktopUpdateBannerComponent';
import {NavbarComponent} from '@src/Components/Root/NavbarComponent';
import {OpenInDesktopComponent} from '@src/Components/Root/OpenInDesktopComponent';
import {ServerStatusService} from '@src/Model/API/ServerStatusService';
import {VersionManager} from '@src/Model/Data/VersionManager';
import {AppPlatform} from '@src/Model/Desktop/AppPlatform';
import {AnalyticsService} from '@src/Model/Analytics/AnalyticsService';
import {DesktopIntegrationService} from '@src/Model/Desktop/DesktopIntegrationService';
import {ConnectivityService} from '@src/Model/Network/ConnectivityService';
import {HotkeyService} from '@src/Model/Hotkeys/HotkeyService';
import {PageScrollbarService} from '@src/PageScrollbarService';
import {RouteChunkPrefetcher} from '@src/Model/Routing/RouteChunkPrefetcher';

@Component({
    selector: 'root',
    templateUrl: './RootComponent.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [
        RouterOutlet,
        FaIconComponent,
        HelpImageViewerComponent,
        ConfirmDialogComponent,
        DesktopUpdateBannerComponent,
        OpenInDesktopComponent,
        ServerStatusLinkComponent,
        NavbarComponent,
        PageLoaderComponent,
    ]
})
export class RootComponent
{

    public readonly faPlugCircleXmark = faPlugCircleXmark;
    public readonly faXmark = faXmark;

    private readonly savedCopyDismissedSignal = signal(false);
    public readonly savedCopyDismissed: Signal<boolean> = this.savedCopyDismissedSignal.asReadonly();

    private readonly pageShownSignal = signal(false);
    public readonly pageShown: Signal<boolean> = this.pageShownSignal.asReadonly();

    public constructor(
        public readonly serverStatus: ServerStatusService,
        private readonly hotkeys: HotkeyService,
        // Injected for its side effect: it starts listening to the router here, so every navigation is counted.
        analytics: AnalyticsService,
        public readonly connectivity: ConnectivityService,
        desktopIntegration: DesktopIntegrationService,
        pageScrollbar: PageScrollbarService,
        public readonly versionManager: VersionManager,
        public readonly platform: AppPlatform,
        chunkPrefetcher: RouteChunkPrefetcher,
    )
    {
        chunkPrefetcher.start(window.location.pathname);
        // A no-op on the website.
        desktopIntegration.start();
        pageScrollbar.start();
    }

    public onPageShown(): void
    {
        this.pageShownSignal.set(true);
    }

    public dismissSavedCopy(): void
    {
        this.savedCopyDismissedSignal.set(true);
    }

    /** A desktop with a touch screen reports `hover: hover`, so the stylesheets key hover-only controls off this class rather than the media query. */
    @HostListener('document:touchstart')
    public onTouchStart(): void
    {
        document.body.classList.add('touch-input');
    }

    /** Firefox ignores `-webkit-user-drag`. Images inside a draggable row are left alone, the drag belongs to the row. */
    @HostListener('document:dragstart', ['$event'])
    public onDragStart(event: DragEvent): void
    {
        if (event.target instanceof HTMLImageElement && event.target.closest('[draggable="true"]') === null) {
            event.preventDefault();
        }
    }

    /** Keys no action claims are left to the browser. */
    @HostListener('document:keydown', ['$event'])
    public onKeyDown(event: KeyboardEvent): void
    {
        if (this.hotkeys.handle(event)) {
            event.preventDefault();
        }
    }

}
