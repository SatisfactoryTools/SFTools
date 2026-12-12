import {Injectable, Type} from '@angular/core';
import {RouteList} from '@src/RouteList';

/**
 * The router downloads a page's code only after the boot resolvers have heard from the API. On a slow connection the
 * two can run side by side, so the page opened by the address the app starts at starts downloading right away.
 */
@Injectable({providedIn: 'root'})
export class RouteChunkPrefetcher
{

	public start(path: string): void
	{
		const loader = this.loaderFor(path.split('/').filter(segment => segment !== ''));
		loader?.().catch(() => undefined);
	}

	private loaderFor(segments: string[]): (() => Promise<Type<unknown>>) | null
	{
		if (segments.length === 0) {
			return null;
		}
		switch (segments[0]) {
			case 'settings':
				return RouteList.loadSettings;
			case 'help':
				return segments[1] === 'editor' ? null : RouteList.loadHelpPage;
			case 'account':
				return RouteList.loadAccount;
			case 'auth':
				return segments[1] === 'login' ? RouteList.loadLogin : null;
		}
		if (RouteList.isReservedSegment(segments[0])) {
			return null;
		}
		switch (segments[1]) {
			case undefined:
			case 'planner':
				return RouteList.loadPlanner;
			case 'codex':
				return RouteList.loadCodexPage;
			case 'map':
				return RouteList.loadMapPage;
			default:
				return null;
		}
	}

}
