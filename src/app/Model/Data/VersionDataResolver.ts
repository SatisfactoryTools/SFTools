import {Injectable} from '@angular/core';
import {HttpErrorResponse} from '@angular/common/http';
import {ActivatedRouteSnapshot, RedirectCommand, Router, RouterStateSnapshot} from '@angular/router';
import {EMPTY, Observable, of} from 'rxjs';
import {catchError, map} from 'rxjs/operators';
import {VersionManager} from '@src/Model/Data/VersionManager';
import {MissingVersionState} from '@src/Model/Data/MissingVersionState';
import {NotificationService} from '@src/Model/NotificationService';
import {ShareVersionLinker} from '@src/Model/Shares/ShareVersionLinker';

@Injectable({providedIn: 'root'})
export class VersionDataResolver
{

	public constructor(
		private readonly versionManager: VersionManager,
		private readonly versionLinker: ShareVersionLinker,
		private readonly notifications: NotificationService,
		private readonly router: Router,
		private readonly missingVersion: MissingVersionState,
	)
	{
	}

	public resolve(route: ActivatedRouteSnapshot, state: RouterStateSnapshot): Observable<null | RedirectCommand>
	{
		const slug = route.paramMap.get('versionSlug')!;
		const version = this.versionManager.findByUrlSlug(slug);
		this.missingVersion.set(null);

		const canonical = version === null ? this.differentCase(slug) : null;
		if (canonical !== null) {
			const tree = this.router.parseUrl(state.url);
			const segments = tree.root.children['primary']?.segments;
			if (segments !== undefined && segments.length > 0) {
				segments[0].path = canonical;
			}
			return of(new RedirectCommand(tree, {replaceUrl: true}));
		}

		// The list itself did not load: the page stays at its address and explains the outage instead of looking like a dead link.
		if (!version && this.versionManager.versionsUnavailable()) {
			this.versionManager.setActiveVersion(slug);
			return of(null);
		}

		if (!version)
		{
			// A link into someone else's custom version is the first this user hears of it, so link it the way the share route does.
			return this.versionLinker.ensure(slug).pipe(
				map(() => {
					this.versionManager.setActiveVersion(slug);
					return null;
				}),
				catchError((err: unknown) => {
					// A 404 is a dead link: the page says so at the same address. A server that did not answer must not look like the version was deleted.
					if (err instanceof HttpErrorResponse && err.status === 404) {
						this.missingVersion.set(slug);
						return of(null);
					}
					this.notifications.show('Could not reach the server to open this version. Try again in a moment.', 10_000);
					this.router.navigate(['/']);
					return EMPTY;
				}),
			);
		}

		this.versionManager.setActiveVersion(slug);
		return of(null);
	}

	/** "/LATEST-STABLE/planner": the slug of a known version typed in other letter case. */
	private differentCase(slug: string): string | null
	{
		const lower = slug.toLowerCase();
		const version = this.versionManager.versions().find(candidate => this.versionManager.urlSlug(candidate).toLowerCase() === lower);
		return version ? this.versionManager.urlSlug(version) : null;
	}

}
