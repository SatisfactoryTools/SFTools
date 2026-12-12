import {Injectable} from '@angular/core';

/**
 * Crawlers and scraping tools run the app in stripped-down engines that still claim to be Chrome: no Worker,
 * an SVG <g> without getCTM, a MutationObserver without observe(). Their errors tell us nothing about real browsers.
 */
@Injectable({providedIn: 'root'})
export class BrowserEnvironment
{

	private static readonly BOT_AGENT = /bot\b|crawler|spider|headless|prerender|lighthouse/i;

	private genuineResult: boolean | null = null;

	public isGenuine(): boolean
	{
		this.genuineResult ??= this.check();
		return this.genuineResult;
	}

	private check(): boolean
	{
		try {
			if (BrowserEnvironment.BOT_AGENT.test(navigator.userAgent) || navigator.webdriver) {
				return false;
			}
			if (typeof Worker === 'undefined' || typeof MutationObserver === 'undefined' || typeof SVGGraphicsElement === 'undefined') {
				return false;
			}
			const group = document.createElementNS('http://www.w3.org/2000/svg', 'g');
			return typeof (group as SVGGElement).getCTM === 'function'
				&& typeof new MutationObserver(() => undefined).observe === 'function';
		} catch {
			return false;
		}
	}

}
