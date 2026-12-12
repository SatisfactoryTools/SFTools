import {Type} from '@angular/core';
import {Routes, UrlMatchResult, UrlSegment} from '@angular/router';
import {ContentComponent} from '@src/Components/Root/ContentComponent';
import {HomeComponent} from '@src/Components/Home/HomeComponent';
import {VersionContextComponent} from '@src/Components/Version/VersionContextComponent';
import {MapTopicCatalog} from '@src/Model/Map/MapTopicCatalog';
import {AuthGuard} from '@src/Model/Auth/AuthGuard';
import {HelpEditorGuard} from '@src/Model/Help/HelpEditorGuard';
import {NotFoundComponent} from '@src/Components/Errors/NotFoundComponent';
import {VersionsResolver} from '@src/Model/Data/VersionsResolver';
import {VersionDataResolver} from '@src/Model/Data/VersionDataResolver';
import {SettingsResolver} from '@src/Model/Settings/SettingsResolver';

export class RouteList
{

	/** One route for 'codex' and any codex path below it, so browsing reuses the component. */
	public static codexMatcher(segments: UrlSegment[]): UrlMatchResult | null
	{
		if (segments.length < 1 || segments[0].path !== 'codex') {
			return null;
		}
		return {consumed: segments, posParams: {}};
	}

	/** One route for 'help' and the slug below it, so moving between articles reuses the component. */
	public static helpMatcher(segments: UrlSegment[]): UrlMatchResult | null
	{
		if (segments.length < 1 || segments.length > 2 || segments[0].path !== 'help') {
			return null;
		}
		return {consumed: segments, posParams: {}};
	}

	/** One route for 'planner', 'planner/:planId' and 'planner/shared/:shareId', so switching plans reuses the component; plan ids are UUIDs, so 'shared' cannot collide. */
	public static plannerMatcher(segments: UrlSegment[]): UrlMatchResult | null
	{
		if (segments.length < 1 || segments.length > 3 || segments[0].path !== 'planner') {
			return null;
		}
		if (segments.length === 3) {
			if (segments[1].path !== 'shared') {
				return null;
			}
			return {consumed: segments, posParams: {shareId: segments[2]}};
		}
		const posParams: Record<string, UrlSegment> = {};
		if (segments.length === 2) {
			posParams['planId'] = segments[1];
		}
		return {consumed: segments, posParams};
	}

	/** Only known topics match, so a mistyped one is a not-found page rather than the plain map. */
	public static mapTopicMatcher(segments: UrlSegment[]): UrlMatchResult | null
	{
		if (segments.length !== 2 || segments[0].path !== 'map' || MapTopicCatalog.find(segments[1].path) === null) {
			return null;
		}
		return {consumed: segments, posParams: {topic: segments[1]}};
	}

	public static legacyMatcher(segments: UrlSegment[]): UrlMatchResult | null
	{
		if (segments.length < 1 || !RouteList.LEGACY_FIRST_SEGMENTS.includes(segments[0].path)) {
			return null;
		}
		return {consumed: segments, posParams: {}};
	}

	public static loadCodexPage(): Promise<Type<unknown>>
	{
		return import('@src/Components/Codex/CodexPageComponent').then(module => module.CodexPageComponent);
	}

	public static loadMapPage(): Promise<Type<unknown>>
	{
		return import('@src/Components/Map/MapPageComponent').then(module => module.MapPageComponent);
	}

	public static loadHelpPage(): Promise<Type<unknown>>
	{
		return import('@src/Components/Help/HelpPageComponent').then(module => module.HelpPageComponent);
	}

	public static loadHelpArticleEditor(): Promise<Type<unknown>>
	{
		return import('@src/Components/HelpEditor/HelpArticleEditorComponent').then(module => module.HelpArticleEditorComponent);
	}

	public static loadHelpEditor(): Promise<Type<unknown>>
	{
		return import('@src/Components/HelpEditor/HelpEditorComponent').then(module => module.HelpEditorComponent);
	}

	public static loadAbout(): Promise<Type<unknown>>
	{
		return import('@src/Components/About/AboutComponent').then(module => module.AboutComponent);
	}

	public static loadCreateVersionPage(): Promise<Type<unknown>>
	{
		return import('@src/Components/Versions/CreateVersionPageComponent').then(module => module.CreateVersionPageComponent);
	}

	public static loadModDetail(): Promise<Type<unknown>>
	{
		return import('@src/Components/Mods/ModDetailComponent').then(module => module.ModDetailComponent);
	}

	public static loadModEditor(): Promise<Type<unknown>>
	{
		return import('@src/Components/ModEditor/ModEditorComponent').then(module => module.ModEditorComponent);
	}

	public static loadModList(): Promise<Type<unknown>>
	{
		return import('@src/Components/Mods/ModListComponent').then(module => module.ModListComponent);
	}

	public static loadSupportedMods(): Promise<Type<unknown>>
	{
		return import('@src/Components/Mods/SupportedModsComponent').then(module => module.SupportedModsComponent);
	}

	public static loadPlanner(): Promise<Type<unknown>>
	{
		return import('@src/Components/Planner/PlannerComponent').then(module => module.PlannerComponent);
	}

	public static loadSettings(): Promise<Type<unknown>>
	{
		return import('@src/Components/Settings/SettingsComponent').then(module => module.SettingsComponent);
	}

	public static loadShareRedirect(): Promise<Type<unknown>>
	{
		return import('@src/Components/Shares/ShareRedirectComponent').then(module => module.ShareRedirectComponent);
	}

	public static loadLegacyUrlRedirect(): Promise<Type<unknown>>
	{
		return import('@src/Components/Legacy/LegacyUrlRedirectComponent').then(module => module.LegacyUrlRedirectComponent);
	}

	public static loadLogin(): Promise<Type<unknown>>
	{
		return import('@src/Components/Auth/LoginComponent').then(module => module.LoginComponent);
	}

	public static loadOAuthCallback(): Promise<Type<unknown>>
	{
		return import('@src/Components/Auth/OAuthCallbackComponent').then(module => module.OAuthCallbackComponent);
	}

	public static loadRegister(): Promise<Type<unknown>>
	{
		return import('@src/Components/Auth/RegisterComponent').then(module => module.RegisterComponent);
	}

	public static loadForgotPassword(): Promise<Type<unknown>>
	{
		return import('@src/Components/Auth/ForgotPasswordComponent').then(module => module.ForgotPasswordComponent);
	}

	public static loadResetPassword(): Promise<Type<unknown>>
	{
		return import('@src/Components/Auth/ResetPasswordComponent').then(module => module.ResetPasswordComponent);
	}

	public static loadAccount(): Promise<Type<unknown>>
	{
		return import('@src/Components/Account/AccountComponent').then(module => module.AccountComponent);
	}

	/** First segments that open a page of their own rather than a game version. */
	public static isReservedSegment(segment: string): boolean
	{
		const pages = RouteList.routes[0].children ?? [];
		return segment === 'help'
			|| RouteList.LEGACY_FIRST_SEGMENTS.includes(segment)
			|| pages.some(route => route.path !== undefined && route.path.split('/')[0] === segment);
	}

	private static readonly LEGACY_FIRST_SEGMENTS: ReadonlyArray<string> = ['0.8', '1.0', '1.0-ficsmas', 'production', 'codex', 'items'];

	// Titles and descriptions are mirrored by tools-api's MetaResolver (which also mirrors the reserved first segments) - keep them in sync.
	public static routes: Routes = [
		{
			path: '',
			component: ContentComponent,
			resolve: {
				versions: VersionsResolver,
				settings: SettingsResolver,
			},
			children: [
				{
					path: '',
					component: HomeComponent,
				},
				{
					path: 'settings',
					title: 'Settings',
					loadComponent: RouteList.loadSettings,
				},
				{
					path: 'settings/:section',
					title: 'Settings',
					loadComponent: RouteList.loadSettings,
				},
				{
					path: 'about',
					title: 'About',
					data: {description: 'Who makes Satisfactory Tools, what it can do, and where to report a bug or ask for a feature.'},
					loadComponent: RouteList.loadAbout,
				},
				{
					path: 'create-version',
					title: 'Create custom version',
					data: {description: 'Make your own game version: add mods, change recipe and power costs, and set up a different world.'},
					loadComponent: RouteList.loadCreateVersionPage,
				},
				{
					path: 'supported-mods',
					title: 'Supported mods',
					data: {description: 'Satisfactory mods you can add to a custom game version and plan with. Suggest the mod you want next.'},
					loadComponent: RouteList.loadSupportedMods,
				},
				// Must precede the ':versionSlug' catch-all.
				{
					path: 'mods',
					title: 'Mods',
					data: {description: 'Upload and manage mod data, then use the mods in your custom game versions.'},
					canActivate: [AuthGuard],
					children: [
						{
							path: '',
							loadComponent: RouteList.loadModList,
						},
						{
							path: ':modId',
							loadComponent: RouteList.loadModDetail,
						},
						{
							path: ':modId/versions/:modVersionId/data',
							loadComponent: RouteList.loadModEditor,
						},
					],
				},
				{
					path: 'mod-editor',
					title: 'Mod editor',
					data: {description: 'Write the items, recipes and buildings of a mod and get the data file to upload.'},
					loadComponent: RouteList.loadModEditor,
				},
				{
					// Must precede the help matcher, which would otherwise read 'editor' as a slug.
					path: 'help/editor',
					title: 'Help editor',
					canActivate: [HelpEditorGuard],
					children: [
						{
							path: '',
							loadComponent: RouteList.loadHelpEditor,
						},
						{
							path: ':id',
							loadComponent: RouteList.loadHelpArticleEditor,
						},
					],
				},
				{
					// Must precede the ':versionSlug' catch-all.
					matcher: RouteList.helpMatcher,
					title: 'Help',
					data: {description: 'Guides and reference for Satisfactory Tools.'},
					loadComponent: RouteList.loadHelpPage,
				},
				{
					path: 'auth',
					children: [
						{
							path: 'login',
							title: 'Sign in',
							loadComponent: RouteList.loadLogin,
						},
						{
							path: 'register',
							title: 'Register',
							loadComponent: RouteList.loadRegister,
						},
						{
							path: 'forgot-password',
							title: 'Forgot password',
							loadComponent: RouteList.loadForgotPassword,
						},
						{
							path: 'reset-password',
							title: 'Reset password',
							loadComponent: RouteList.loadResetPassword,
						},
						{
							path: 'callback/:provider',
							title: 'Sign in',
							loadComponent: RouteList.loadOAuthCallback,
						},
					],
				},
				{
					path: 'account',
					title: 'Account',
					canActivate: [AuthGuard],
					loadComponent: RouteList.loadAccount,
				},
				{
					// Must precede the ':versionSlug' catch-all.
					path: 'shared/:shareId',
					loadComponent: RouteList.loadShareRedirect,
				},
				{
					// Must precede the ':versionSlug' catch-all, which would send them home.
					matcher: RouteList.legacyMatcher,
					loadComponent: RouteList.loadLegacyUrlRedirect,
				},
				{
					path: ':versionSlug',
					component: VersionContextComponent,
					resolve: {
						versionData: VersionDataResolver,
					},
					children: [
						{
							path: '',
							redirectTo: 'planner',
							pathMatch: 'full',
						},
						{
							matcher: RouteList.codexMatcher,
							title: 'Codex ({V})',
							data: {description: 'Searchable codex of items, recipes, buildings and schematics in Satisfactory ({V}).'},
							loadComponent: RouteList.loadCodexPage,
						},
						{
							path: 'map',
							title: 'Interactive map ({V})',
							data: {description: MapTopicCatalog.MAP_DESCRIPTION},
							loadComponent: RouteList.loadMapPage,
						},
						{
							matcher: RouteList.mapTopicMatcher,
							loadComponent: RouteList.loadMapPage,
						},
						{
							matcher: RouteList.plannerMatcher,
							title: 'Production calculator & planner ({V})',
							// The main page: other pages fetch its code in the background.
							data: {preload: true},
							loadComponent: RouteList.loadPlanner,
						},
						{
							path: '**',
							component: NotFoundComponent,
						},
					],
				},
				{
					path: '**',
					component: NotFoundComponent,
				},
			],
		},
	];

}
