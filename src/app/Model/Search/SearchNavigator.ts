import {Injectable} from '@angular/core';
import {Router} from '@angular/router';
import {VersionManager} from '@src/Model/Data/VersionManager';
import {PlanManager} from '@src/Model/Planner/PlanManager';
import {SearchResult} from '@src/Model/Search/SearchResult';
import {SearchResultType} from '@src/Model/Search/SearchResultType';
import {PlannerLinks} from '@src/Model/Planner/PlannerLinks';
import {SearchVersionSource} from '@src/Model/Search/SearchVersionSource';
import {CodexSlugs} from '@src/Components/Codex/CodexSlugs';
import {DesktopBridge} from '@src/Model/Desktop/DesktopBridge';
import {PlannerPanelHost} from '@src/Model/Planner/PlannerPanelHost';

@Injectable({providedIn: 'root'})
export class SearchNavigator
{

	private static readonly CODEX_TYPES: ReadonlyArray<SearchResultType> = ['item', 'recipe', 'building', 'schematic'];

	public constructor(
		private readonly versionManager: VersionManager,
		private readonly planManager: PlanManager,
		private readonly router: Router,
		private readonly plannerLinks: PlannerLinks,
		private readonly versionSource: SearchVersionSource,
		private readonly panelHost: PlannerPanelHost,
		private readonly codexSlugs: CodexSlugs,
	)
	{
	}

	/** Codex and help results open in the planner's panels while the planner is on screen. */
	public opensInPanel(result: SearchResult): boolean
	{
		if (this.panelHost.opener() === null) {
			return false;
		}
		if (result.type === 'article') {
			return true;
		}
		return SearchNavigator.CODEX_TYPES.includes(result.type) && !this.versionSource.borrowed();
	}

	/** Ctrl/middle click: the codex or help page itself, in a new tab (in place in the desktop app, which has no tabs). */
	public openFullPage(result: SearchResult): void
	{
		const commands = this.pageCommands(result);
		if (commands === null) {
			this.open(result);
			return;
		}
		const tree = this.router.createUrlTree(commands.path, {fragment: commands.fragment});
		if (DesktopBridge.detected()) {
			void this.router.navigateByUrl(tree);
			return;
		}
		window.open(this.router.serializeUrl(tree), '_blank', 'noopener');
	}

	public open(result: SearchResult, fullPage = false): void
	{
		if (!fullPage && this.opensInPanel(result)) {
			const opener = this.panelHost.opener()!;
			if (result.type === 'article') {
				opener.openHelp(result.id);
			} else {
				opener.openCodex(`${this.codexSection(result.type)}/${result.id}`);
			}
			return;
		}

		if (result.run !== undefined) {
			// After the search box has closed and given focus back, so keys meant for the canvas (find, select all) apply.
			const run = result.run;
			setTimeout(() => run());
			return;
		}
		// Help is about the tool, not a game version, so it opens without an active version.
		if (result.type === 'article') {
			const [slug, anchor] = result.id.split('#');
			void this.router.navigate(['/', 'help', slug], {fragment: anchor});
			return;
		}
		if (result.type === 'version') {
			const target = this.versionManager.findById(result.id);
			if (target !== null) {
				void this.router.navigate(['/', this.versionManager.urlSlug(target)]);
			}
			return;
		}

		// Outside a version, game results come from the version the search borrowed them from.
		const version = this.versionSource.version();
		if (version === null) {
			return;
		}
		const slug = this.versionManager.urlSlug(version);

		switch (result.type) {
			case 'plan':
				void this.plannerLinks.open(version, result.id);
				return;
			case 'folder':
				// Folder selection has no URL state, so it is set in the store after navigating.
				void this.plannerLinks.open(version)
					.then(() => this.planManager.setActiveFolder(result.id));
				return;
			default:
				void this.router.navigate(this.pageCommands(result)!.path);
		}
	}

	private pageCommands(result: SearchResult): {path: string[]; fragment?: string} | null
	{
		if (result.type === 'article') {
			const [slug, anchor] = result.id.split('#');
			return {path: ['/', 'help', slug], fragment: anchor};
		}
		const version = this.versionSource.version();
		if (version === null || !SearchNavigator.CODEX_TYPES.includes(result.type)) {
			return null;
		}
		const section = this.codexSection(result.type);
		const data = this.versionSource.data();
		const entry = data !== null ? this.codexSlugs.forData(data).slugOf(section, result.id) : result.id;
		return {path: ['/', this.versionManager.urlSlug(version), 'codex', section, entry]};
	}

	private codexSection(type: SearchResultType): string
	{
		switch (type) {
			case 'item': return 'items';
			case 'recipe': return 'recipes';
			case 'building': return 'buildings';
			default: return 'schematics';
		}
	}

}
