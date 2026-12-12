import {Signal} from '@angular/core';
import {ActivatedRoute, Router, UrlTree} from '@angular/router';
import {CodexLink} from '@src/Components/Codex/CodexLink';
import {CodexSlugs} from '@src/Components/Codex/CodexSlugs';

export abstract class CodexNavigation
{

	public abstract readonly path: Signal<string>;

	/** The list filter chips picked on this page; null = the list's default. */
	public abstract readonly show: Signal<string | null>;

	protected abstract readonly showParam: string;

	protected constructor(
		private readonly router: Router,
		private readonly route: ActivatedRoute,
		private readonly slugs: CodexSlugs,
	)
	{
	}

	public urlTree(path: string): UrlTree
	{
		const link = this.linkFor(this.slugs.toPublic(path));
		return this.router.createUrlTree(link.commands, {
			relativeTo: this.route,
			queryParams: link.queryParams ?? undefined,
			queryParamsHandling: link.queryParamsHandling,
		});
	}

	public navigate(path: string): Promise<boolean>
	{
		return this.router.navigateByUrl(this.urlTree(path));
	}

	public setShow(value: string | null): Promise<boolean>
	{
		return this.router.navigate([], {
			relativeTo: this.route,
			queryParams: {[this.showParam]: value},
			queryParamsHandling: 'merge',
			replaceUrl: true,
		});
	}

	protected abstract linkFor(path: string): CodexLink;

}
