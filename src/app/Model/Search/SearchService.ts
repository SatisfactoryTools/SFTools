import {Injectable} from '@angular/core';
import {SchematicType} from '@src/Model/API/Schema/Data/Parts/SchematicType';
import {VersionManager} from '@src/Model/Data/VersionManager';
import {HelpArticleSummary} from '@src/Model/API/Schema/Help/HelpArticleSummary';
import {Version} from '@src/Model/API/Schema/Version';
import {CosmeticBuildings} from '@src/Model/Data/CosmeticBuildings';
import {Data} from '@src/Model/Data/Data';
import {HelpManager} from '@src/Model/Help/HelpManager';
import {HelpNavigation} from '@src/Components/Help/HelpNavigation';
import {PlanManager} from '@src/Model/Planner/PlanManager';
import {ModFilter} from '@src/Model/Mods/ModFilter';
import {SearchCommand} from '@src/Model/Search/SearchCommand';
import {SearchCommandRegistry} from '@src/Model/Search/SearchCommandRegistry';
import {SearchResult} from '@src/Model/Search/SearchResult';
import {SearchResultGroup} from '@src/Model/Search/SearchResultGroup';
import {SearchResultType} from '@src/Model/Search/SearchResultType';
import {SearchVersionSource} from '@src/Model/Search/SearchVersionSource';
import {TextMatcher} from '@src/Model/Search/TextMatcher';

@Injectable({providedIn: 'root'})
export class SearchService
{

	private static readonly MAX_RESULTS_PER_GROUP = 5;
	private static readonly MAX_FLAT_RESULTS = 12;
	private static readonly MAX_FLAT_RESULTS_PER_TYPE = 3;
	private static readonly ALL_TYPES: SearchResultType[] = ['plan', 'folder', 'page', 'action', 'item', 'recipe', 'building', 'schematic', 'setting', 'version', 'article'];
	private static readonly COMMAND_TYPES: ReadonlySet<SearchResultType> = new Set<SearchResultType>(['page', 'setting', 'action']);
	private static readonly GROUP_LABELS: Record<SearchResultType, string> = {
		plan: 'Plans',
		folder: 'Folders',
		page: 'Pages',
		action: 'Actions',
		item: 'Items',
		recipe: 'Recipes',
		building: 'Buildings',
		schematic: 'Schematics',
		setting: 'Settings',
		version: 'Versions',
		article: 'Help',
	};
	private static readonly DEMOTED_SCHEMATICS: ReadonlySet<string> = new Set<string>([SchematicType.AwesomeSink, SchematicType.Customisation]);
	/** A help article found by its keywords or a heading is more likely what was meant than a word deep in a game description. */
	private static readonly SCORE_HELP_KEYWORD = TextMatcher.SCORE_DESCRIPTION + 4;
	/** Found by an extra word rather than its name: below every name match. */
	private static readonly SCORE_COMMAND_KEYWORD = TextMatcher.SCORE_NAME_INSIDE_WORD - 2;

	public static readonly MIN_QUERY_LENGTH = 2;

	private vocabularyFor: Data | null | undefined = undefined;
	private vocabulary: Set<string> = new Set();

	public constructor(
		private readonly versionManager: VersionManager,
		private readonly planManager: PlanManager,
		private readonly help: HelpManager,
		private readonly matcher: TextMatcher,
		private readonly versionSource: SearchVersionSource,
		private readonly commandRegistry: SearchCommandRegistry,
	)
	{
	}

	public search(
		query: string,
		types: SearchResultType[] = SearchService.ALL_TYPES,
		limitPerGroup: number = SearchService.MAX_RESULTS_PER_GROUP,
		modFilter: ModFilter | null = null,
	): SearchResultGroup[]
	{
		const normalized = this.matcher.normalize(query);
		if (normalized.length < SearchService.MIN_QUERY_LENGTH) {
			return [];
		}

		const commands = this.commandsFor(types);
		return types
			.map(type => this.group(
				SearchService.GROUP_LABELS[type],
				this.candidates(type, normalized, commands).filter(result => modFilter === null || (result !== null && modFilter.matches(result.mod ?? null))),
				limitPerGroup,
			))
			.filter(group => group.results.length > 0);
	}

	/** One list for every kind: best match first, ties go to the kind listed first in ALL_TYPES. */
	public searchFlat(
		query: string,
		limit: number = SearchService.MAX_FLAT_RESULTS,
		limitPerType: number = SearchService.MAX_FLAT_RESULTS_PER_TYPE,
	): SearchResult[]
	{
		const normalized = this.matcher.normalize(query);
		if (normalized.length < SearchService.MIN_QUERY_LENGTH) {
			return [];
		}

		const commands = this.commandsFor(SearchService.ALL_TYPES);
		const ranked = SearchService.ALL_TYPES
			.flatMap(type => this.candidates(type, normalized, commands))
			.filter((candidate): candidate is SearchResult => candidate !== null)
			.sort((a, b) => b.score - a.score
				|| SearchService.ALL_TYPES.indexOf(a.type) - SearchService.ALL_TYPES.indexOf(b.type)
				|| a.name.localeCompare(b.name));

		// Within one kind of match, a crowded kind goes after the first few of every other kind - but never below a weaker kind of match.
		const counts = new Map<string, number>();
		return ranked
			.map((result, index) => {
				const tier = this.matcher.tier(result.score);
				const key = `${tier}:${result.type}`;
				const count = counts.get(key) ?? 0;
				counts.set(key, count + 1);
				return {result, index, tier, demoted: result.demoted ? 1 : 0, overflow: count >= limitPerType ? 1 : 0};
			})
			.sort((a, b) => b.tier - a.tier || a.demoted - b.demoted || a.overflow - b.overflow || a.index - b.index)
			.slice(0, limit)
			.map(entry => entry.result);
	}

	/**
	 * For a search that found nothing: the query with one typo fixed per word ("moduler" → "modular"), or null.
	 * Only names are used as the word list, so a correction always leads somewhere.
	 */
	public correct(query: string): string | null
	{
		if (this.matcher.normalize(query).length < SearchService.MIN_QUERY_LENGTH) {
			return null;
		}
		return this.matcher.correct(query, this.vocabularyOf(this.versionSource.data()));
	}

	private vocabularyOf(data: Data | null): Set<string>
	{
		if (this.vocabularyFor !== data) {
			const names = [
				...(data?.items ?? []).map(item => item.name),
				...(data?.recipes ?? []).map(recipe => recipe.name),
				...(data?.buildings ?? []).map(building => building.name),
				...(data?.schematics ?? []).map(schematic => schematic.name),
				...Object.values(this.help.articles()).map(article => article.title),
				...this.commandRegistry.commands().map(command => command.label),
			];
			this.vocabulary = new Set(names.flatMap(name => this.matcher.words(name)));
			this.vocabularyFor = data;
		}
		return this.vocabulary;
	}

	private commandsFor(types: readonly SearchResultType[]): SearchCommand[]
	{
		return types.some(type => SearchService.COMMAND_TYPES.has(type)) ? this.commandRegistry.commands() : [];
	}

	private candidates(type: SearchResultType, query: string, commands: SearchCommand[]): (SearchResult | null)[]
	{
		const data = this.versionSource.data();
		switch (type) {
			case 'plan':
				if (this.versionManager.activeVersion() === null) {
					return [];
				}
				return this.planManager.plans().map(plan => {
					const result = this.result('plan', plan.id, plan.name, [], null, query);
					return result !== null && plan.parentPlanId !== null ? {...result, kindLabel: 'Subplan'} : result;
				});
			case 'folder':
				if (this.versionManager.activeVersion() === null) {
					return [];
				}
				return this.planManager.folders().map(folder =>
					this.result('folder', folder.id, folder.name, [], null, query));
			case 'item':
				return (data?.items ?? []).map(item =>
					this.withMod(this.result('item', item.className, item.name, [item.icon], item.description, query), item.mod));
			case 'recipe':
				return (data?.recipes ?? []).filter(recipe => !recipe.inBuildGun).map(recipe =>
					this.withMod(this.result('recipe', recipe.className, recipe.name, recipe.products.map(p => p.item?.icon ?? null), null, query), recipe.mod));
			case 'building':
				return (data?.buildings ?? []).map(building =>
					this.demote(
						this.withMod(this.result('building', building.className, building.name, [building.icon], building.description, query), building.mod),
						CosmeticBuildings.has(building.className),
					));
			case 'schematic':
				return (data?.schematics ?? []).map(schematic =>
					this.demote(
						this.withMod(this.result('schematic', schematic.className, schematic.name, [schematic.icon], schematic.description, query), schematic.mod),
						SearchService.DEMOTED_SCHEMATICS.has(schematic.type),
					));
			case 'version':
				return this.versionManager.versions().map(version => this.versionResult(version, query));
			case 'article':
				return Object.entries(this.help.articles()).map(([slug, article]) => this.articleResult(slug, article, query));
			case 'page':
			case 'setting':
			case 'action':
				return commands.filter(command => command.type === type).map(command => this.commandResult(command, query));
		}
	}

	private withMod(result: SearchResult | null, mod: string | null): SearchResult | null
	{
		return result !== null ? {...result, mod} : null;
	}

	private demote(result: SearchResult | null, demoted: boolean): SearchResult | null
	{
		return result !== null && demoted ? {...result, demoted: true} : result;
	}

	private result(
		type: SearchResultType,
		id: string,
		name: string,
		icons: (string | null)[],
		description: string | null,
		query: string,
	): SearchResult | null
	{
		const match = this.matcher.match(query, name, description);
		return match !== null ? {type, id, name, icons, ...match} : null;
	}

	private commandResult(command: SearchCommand, query: string): SearchResult | null
	{
		const base = {
			type: command.type,
			id: command.id,
			name: command.label,
			icons: [],
			kindLabel: command.kindLabel,
			hotkey: command.hotkey,
			faIcon: command.icon,
			run: () => command.run(),
		};
		const detail = command.detail ? [{text: command.detail, match: false}] : null;
		const match = this.matcher.match(query, command.label);
		if (match !== null) {
			return {...base, score: match.score, nameFragments: match.nameFragments, snippet: detail};
		}
		const keyword = (command.keywords ?? '').split(' ').some(word => word !== '' && this.matcher.matches(query, word))
			|| (command.keywords !== undefined && this.matcher.matches(query, command.keywords));
		return keyword
			? {...base, score: SearchService.SCORE_COMMAND_KEYWORD, nameFragments: [{text: command.label, match: false}], snippet: detail}
			: null;
	}

	private versionResult(version: Version, query: string): SearchResult | null
	{
		const result = this.result('version', version.id, version.name, [], null, query);
		if (result === null) {
			return null;
		}
		const detail = version.custom ? 'Custom version' : this.versionManager.gameVersionRange(version);
		return detail !== null ? {...result, snippet: [{text: detail, match: false}]} : result;
	}

	private articleResult(slug: string, article: HelpArticleSummary, query: string): SearchResult | null
	{
		const direct = this.result('article', slug, article.title, [], article.summary, query);
		if (direct !== null) {
			return direct.score === TextMatcher.SCORE_DESCRIPTION ? {...direct, score: SearchService.SCORE_HELP_KEYWORD} : direct;
		}

		const section = article.sections.find(entry => this.matcher.matches(query, entry.title));
		if (section !== undefined) {
			return {
				type: 'article',
				id: HelpNavigation.pathFor(slug, section.id),
				name: article.title,
				icons: [],
				score: SearchService.SCORE_HELP_KEYWORD,
				nameFragments: [{text: article.title, match: false}],
				snippet: this.matcher.match(query, section.title)?.nameFragments ?? null,
			};
		}

		return article.keywords.some(keyword => this.matcher.matches(query, keyword))
			? {
				type: 'article',
				id: slug,
				name: article.title,
				icons: [],
				score: SearchService.SCORE_HELP_KEYWORD,
				nameFragments: [{text: article.title, match: false}],
				snippet: null,
			}
			: null;
	}

	private group(label: string, candidates: (SearchResult | null)[], limit: number): SearchResultGroup
	{
		const results = candidates
			.filter((candidate): candidate is SearchResult => candidate !== null)
			.sort((a, b) => this.matcher.tier(b.score) - this.matcher.tier(a.score)
				|| (a.demoted ? 1 : 0) - (b.demoted ? 1 : 0)
				|| b.score - a.score
				|| a.name.localeCompare(b.name))
			.slice(0, limit);
		return {label, results};
	}

}
