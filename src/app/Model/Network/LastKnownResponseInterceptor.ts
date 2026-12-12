import {Injectable, Optional} from '@angular/core';
import {HttpErrorResponse, HttpEvent, HttpHandler, HttpInterceptor, HttpRequest, HttpResponse} from '@angular/common/http';
import {Observable, from, of, throwError} from 'rxjs';
import {catchError, switchMap, tap} from 'rxjs/operators';
import {env} from '@env/env';
import {ServerStatusService} from '@src/Model/API/ServerStatusService';
import {AuthService} from '@src/Model/Auth/AuthService';
import {DesktopBridge} from '@src/Model/Desktop/DesktopBridge';

/**
 * The website's small counterpart to the desktop offline cache: the version list and the game data last loaded are kept,
 * so a server outage does not stop someone who plans without an account. Outermost, so the copy answers only after the
 * retries gave up (or at once when the browser knows it is offline).
 */
@Injectable()
export class LastKnownResponseInterceptor implements HttpInterceptor
{

	private static readonly CACHE_NAME = 'sftools.lastKnown';
	private static readonly LAST_MODIFIED = 'x-sftools-last-modified';

	private static readonly KEPT = [
		/\/v1\/versions$/,
		/\/v1\/versions\/[0-9a-f-]{36}$/,
		/\/data\/versions\/[^?]+\.json$/,
	];

	/** Only a gateway or connection failure means the server is away; a 4xx answer is real. */
	private static readonly OUTAGE_STATUSES = [0, 502, 503, 504];

	/** The account's version list includes its custom versions; it does not stay on the device after signing out. */
	public static forgetAccount(): void
	{
		if (typeof caches === 'undefined') {
			return;
		}
		caches.open(LastKnownResponseInterceptor.CACHE_NAME)
			.then(async cache => {
				for (const request of await cache.keys()) {
					if (request.url.includes('sftoolsScope=account')) {
						await cache.delete(request);
					}
				}
			})
			.catch(() => undefined);
	}

	public constructor(
		private readonly auth: AuthService,
		private readonly serverStatus: ServerStatusService,
		@Optional() private readonly desktop: DesktopBridge | null,
	)
	{
	}

	public intercept(req: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>>
	{
		if (this.desktop !== null || typeof caches === 'undefined' || req.method !== 'GET' || req.responseType !== 'json' || !this.isKept(req.url)) {
			return next.handle(req);
		}
		const key = this.keyOf(req);
		// Once one request had to fall back, the next ones do not wait through the whole backoff again; Try again clears this.
		if (!navigator.onLine || this.serverStatus.usingSavedCopy()) {
			return from(this.read(key)).pipe(switchMap(body => body === undefined ? this.network(key, req, next) : this.cached(body, req)));
		}
		return this.network(key, req, next);
	}

	private network(key: string, req: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>>
	{
		return next.handle(req).pipe(
			tap(event => {
				if (event instanceof HttpResponse && event.status === 200) {
					this.serverStatus.clearSavedCopy();
					void this.store(key, event);
				}
			}),
			catchError((err: unknown) => err instanceof HttpErrorResponse && LastKnownResponseInterceptor.OUTAGE_STATUSES.includes(err.status)
				? this.fromCache(key, req, err)
				: throwError(() => err)),
		);
	}

	private isKept(url: string): boolean
	{
		return url.startsWith(env.apiUrl) && LastKnownResponseInterceptor.KEPT.some(pattern => pattern.test(url));
	}

	/** The version list differs by account (custom versions), the data files do not. A Cache API key must be a URL, so the scope rides along as a query parameter. */
	private keyOf(req: HttpRequest<unknown>): string
	{
		const scope = !req.url.includes('/v1/') ? 'all' : this.auth.isAuthenticated() ? 'account' : 'anonymous';
		return `${req.urlWithParams}${req.urlWithParams.includes('?') ? '&' : '?'}sftoolsScope=${scope}`;
	}

	private async store(key: string, response: HttpResponse<unknown>): Promise<void>
	{
		try {
			const cache = await caches.open(LastKnownResponseInterceptor.CACHE_NAME);
			const lastModified = response.headers.get('last-modified');
			// The game data is several megabytes and rarely changes: skip rewriting the same copy.
			if (lastModified !== null) {
				const kept = await cache.match(key);
				if (kept?.headers.get(LastKnownResponseInterceptor.LAST_MODIFIED) === lastModified) {
					return;
				}
			}
			await cache.put(key, new Response(JSON.stringify(response.body), {
				headers: {'content-type': 'application/json', ...(lastModified === null ? {} : {[LastKnownResponseInterceptor.LAST_MODIFIED]: lastModified})},
			}));
		} catch {
			// Blocked or full storage: there is just no copy for next time.
		}
	}

	private fromCache(key: string, req: HttpRequest<unknown>, failure: HttpErrorResponse): Observable<HttpEvent<unknown>>
	{
		return from(this.read(key)).pipe(switchMap(body => body === undefined ? throwError(() => failure) : this.cached(body, req)));
	}

	private cached(body: unknown, req: HttpRequest<unknown>): Observable<HttpEvent<unknown>>
	{
		this.serverStatus.reportSavedCopy();
		return of(new HttpResponse({body, status: 200, statusText: 'OK (saved copy)', url: req.urlWithParams}));
	}

	private async read(key: string): Promise<unknown>
	{
		try {
			const cache = await caches.open(LastKnownResponseInterceptor.CACHE_NAME);
			const kept = await cache.match(key);
			return kept === undefined ? undefined : await kept.json() as unknown;
		} catch {
			return undefined;
		}
	}

}
