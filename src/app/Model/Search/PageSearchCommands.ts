import {Injectable} from '@angular/core';
import {Router} from '@angular/router';
import {faFileLines} from '@fortawesome/free-solid-svg-icons';
import {SettingsSectionCatalog} from '@src/Components/Settings/SettingsSectionCatalog';
import {AuthService} from '@src/Model/Auth/AuthService';
import {AppPlatform} from '@src/Model/Desktop/AppPlatform';
import {VersionManager} from '@src/Model/Data/VersionManager';
import {MapTopicCatalog} from '@src/Model/Map/MapTopicCatalog';
import {PlannerLocationService} from '@src/Model/Planner/PlannerLocationService';
import {SearchCommand} from '@src/Model/Search/SearchCommand';
import {SearchCommandSource} from '@src/Model/Search/SearchCommandSource';
import {SearchVersionSource} from '@src/Model/Search/SearchVersionSource';

/** The pages of the site; planner, codex and map ones open in the version the search looks at. */
@Injectable({providedIn: 'root'})
export class PageSearchCommands implements SearchCommandSource
{

	private static readonly CODEX_SECTIONS: ReadonlyArray<[string, string]> = [
		['items', 'Items'],
		['recipes', 'Recipes'],
		['buildings', 'Buildings'],
		['schematics', 'Schematics'],
	];

	public constructor(
		private readonly router: Router,
		private readonly versionManager: VersionManager,
		private readonly versionSource: SearchVersionSource,
		private readonly plannerLocation: PlannerLocationService,
		private readonly auth: AuthService,
		private readonly platform: AppPlatform,
	)
	{
	}

	public searchCommands(): SearchCommand[]
	{
		const commands: SearchCommand[] = [
			{...this.page('home', 'Start page', ['/'], 'home versions'), hotkey: 'app.home'},
			this.page('help', 'Help', ['/help'], 'tutorials guide articles'),
			{...this.page('settings', 'Settings', ['/settings'], 'options preferences'), hotkey: 'app.settings'},
			...SettingsSectionCatalog.SECTIONS.map(section => this.page(`settings-${section.id}`, `${section.label} settings`, ['/settings', section.id], null)),
			this.page('about', 'About Satisfactory Tools', ['/about'], 'credits contact'),
			this.page('mods', 'Mods', ['/mods'], 'modded'),
			this.page('supported-mods', 'Supported mods', ['/supported-mods'], 'suggest mod'),
			this.page('create-version', 'Create a custom version', ['/create-version'], 'cost multiplier modded world'),
			this.auth.isAuthenticated()
				? this.page('account', 'Account', ['/account'], 'profile sign out email')
				: this.page('sign-in', 'Sign in', ['/auth', 'login'], 'log in register account'),
		];
		if (this.platform.desktop || this.platform.desktopAppPublic) {
			commands.push(this.page('settings-desktop', 'Desktop app settings', ['/settings', SettingsSectionCatalog.DESKTOP.id], 'download install'));
		}

		const version = this.versionSource.version();
		if (version !== null) {
			const slug = this.versionManager.urlSlug(version);
			const location = this.plannerLocation.location();
			const planner = ['/', slug, 'planner'];
			if (location !== null && location.versionSlug === slug && location.planId !== null) {
				planner.push(location.planId);
			}
			commands.push(
				this.page('planner', 'Planner', planner, 'calculator production plans', version.name),
				this.page('codex', 'Codex', ['/', slug, 'codex'], 'wiki items recipes buildings', version.name),
				...PageSearchCommands.CODEX_SECTIONS.map(([section, label]) => this.page(`codex-${section}`, `${label} in the codex`, ['/', slug, 'codex', section], null, version.name)),
				this.page('map', 'Map', ['/', slug, 'map'], 'interactive world resource nodes', version.name),
				...MapTopicCatalog.TOPICS.map(topic => this.page(`map-${topic.slug}`, topic.heading, ['/', slug, 'map', topic.slug], topic.label, `Map · ${version.name}`)),
			);
		}
		return commands;
	}

	private page(id: string, label: string, link: string[], keywords: string | null, detail: string | null = null): SearchCommand
	{
		return {
			id: `page:${id}`,
			type: 'page',
			label,
			detail,
			keywords: keywords ?? undefined,
			icon: faFileLines,
			run: () => void this.router.navigate(link),
		};
	}

}
