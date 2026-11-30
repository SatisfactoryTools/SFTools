import {Injectable, Optional, effect, untracked} from '@angular/core';
import {NavigationEnd, Router} from '@angular/router';
import {filter} from 'rxjs/operators';
import {env} from '@env/env';
import {DesktopBridge} from '@src/Model/Desktop/DesktopBridge';
import {ConnectivityService} from '@src/Model/Network/ConnectivityService';
import {PublicUrlService} from '@src/Model/Desktop/PublicUrlService';
import {MatomoQueue} from '@src/Model/Analytics/MatomoQueue';

@Injectable({providedIn: 'root'})
export class AnalyticsService
{

	private static readonly UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;

	private readonly enabled: boolean;
	/** The webview's user agent alone does not tell the desktop app from a browser. */
	private readonly platform: 'web' | 'desktop';
	private loaded = false;

	public constructor(
		router: Router,
		private readonly connectivity: ConnectivityService,
		private readonly publicUrl: PublicUrlService,
		@Optional() desktop: DesktopBridge | null,
	)
	{
		this.enabled = env.matomo.siteId !== null;
		this.platform = desktop === null ? 'web' : 'desktop';
		if (!this.enabled) {
			return;
		}
		this.configure(env.matomo.url, env.matomo.siteId!, env.matomo.platformDimensionId);

		// The host is not reachable offline, so the script is fetched on the first online moment (and again if that failed).
		effect(() => {
			if (this.connectivity.online() && !this.loaded) {
				untracked(() => this.load(env.matomo.url));
			}
		});

		let first = true;
		router.events.pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd)).subscribe(event => {
			// The website's URLs even in the desktop app, so a page counts the same wherever it was opened.
			const url = new URL(this.publicUrl.url(event.urlAfterRedirects));
			if (this.connectivity.online()) {
				this.push(['setCustomUrl', this.trackedUrl(url)]);
				this.push(['setDocumentTitle', document.title]);
				this.push(['trackPageView']);
			}
			if (first) {
				first = false;
				const from = url.searchParams.get('from');
				if (from !== null) {
					this.trackEvent('Arrival', from);
				}
			}
		});
	}

	public trackEvent(category: string, action: string, name?: string, value?: number): void
	{
		if (!this.enabled || !this.connectivity.online()) {
			return;
		}
		this.push(['trackEvent', category, action, name, value]);
	}

	/**
	 * Query strings carry sign-in codes and reset tokens, and plan and share ids open the plan for anyone holding them,
	 * so only the path goes out, with ids replaced.
	 */
	private trackedUrl(url: URL): string
	{
		return this.publicUrl.url(url.pathname.replace(AnalyticsService.UUID, ':id'));
	}

	/** Blockers replace or stub out _paq (and the tracker itself can throw), and analytics must never break the app. */
	private push(command: unknown[]): void
	{
		try {
			const holder = window as unknown as {_paq?: unknown};
			holder._paq ??= [];
			const queue = holder._paq as Partial<MatomoQueue> | null;
			if (typeof queue?.push === 'function') {
				queue.push(command);
			}
		} catch {
			// ignored on purpose
		}
	}

	/** Matomo applies commands queued before the script exists once it runs. */
	private configure(url: string, siteId: number, platformDimensionId: number | null): void
	{
		this.push(['disableCookies']);
		this.push(['setDoNotTrack', true]);
		this.push(['enableLinkTracking']);
		this.push(['setTrackerUrl', `${url}matomo.php`]);
		this.push(['setSiteId', String(siteId)]);
		// Set once on the tracker, it rides along with every page view and event after it.
		if (platformDimensionId !== null) {
			this.push(['setCustomDimension', platformDimensionId, this.platform]);
		}
	}

	private load(url: string): void
	{
		this.loaded = true;
		try {
			const script = document.createElement('script');
			script.async = true;
			script.src = `${url}matomo.js`;
			// A failed or blocked fetch lets the next online moment try again; the queued commands wait meanwhile.
			script.addEventListener('error', () => {
				script.remove();
				this.loaded = false;
			});
			document.head.appendChild(script);
		} catch {
			this.loaded = false;
		}
	}

}
