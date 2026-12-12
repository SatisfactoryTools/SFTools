import {Injectable, computed, effect, signal} from '@angular/core';
import {CodexNavigation} from '@src/Components/Codex/CodexNavigation';
import {ModFilter} from '@src/Model/Mods/ModFilter';
import {SearchResult} from '@src/Model/Search/SearchResult';
import {SearchResultGroup} from '@src/Model/Search/SearchResultGroup';
import {SearchResultType} from '@src/Model/Search/SearchResultType';
import {SearchService} from '@src/Model/Search/SearchService';

@Injectable()
export class CodexSearchState
{

	private static readonly CODEX_TYPES: SearchResultType[] = ['item', 'recipe', 'building', 'schematic'];

	// A single section is the whole answer, so it may list far more than the everything search.
	private static readonly RESULTS_PER_GROUP_ALL = 8;
	private static readonly RESULTS_PER_GROUP_SECTION = 40;

	private readonly querySignal = signal('');
	public readonly query = this.querySignal.asReadonly();

	private readonly activeIndexSignal = signal(0);
	public readonly activeIndex = this.activeIndexSignal.asReadonly();

	public readonly types = computed<SearchResultType[]>(() => {
		const type = this.sectionType(this.navigation.path().split('/')[0]);
		return type !== null ? [type] : CodexSearchState.CODEX_TYPES;
	});

	public readonly scopeLabel = computed<string>(() => {
		const section = this.navigation.path().split('/')[0];
		return this.sectionType(section) !== null ? section : 'codex';
	});

	/** The typo fallback only kicks in when the query as typed finds nothing. */
	private readonly outcome = computed<{groups: SearchResultGroup[]; correctedQuery: string | null}>(() => {
		const types = this.types();
		const limit = types.length === 1 ? CodexSearchState.RESULTS_PER_GROUP_SECTION : CodexSearchState.RESULTS_PER_GROUP_ALL;
		const groups = this.searchService.search(this.querySignal(), types, limit, this.modFilter);
		const corrected = groups.length === 0 ? this.searchService.correct(this.querySignal()) : null;
		if (corrected === null) {
			return {groups, correctedQuery: null};
		}
		const correctedGroups = this.searchService.search(corrected, types, limit, this.modFilter);
		return {groups: correctedGroups, correctedQuery: correctedGroups.length > 0 ? corrected : null};
	});

	public readonly groups = computed(() => this.outcome().groups);

	public readonly correctedQuery = computed(() => this.outcome().correctedQuery);

	public readonly flatResults = computed<SearchResult[]>(() => this.groups().flatMap(group => group.results));

	public readonly active = computed<boolean>(() => this.querySignal().trim() !== '');

	public constructor(
		private readonly searchService: SearchService,
		private readonly navigation: CodexNavigation,
		public readonly modFilter: ModFilter,
	)
	{
		effect(() => {
			this.navigation.path();
			this.querySignal.set('');
		});
	}

	public setQuery(query: string): void
	{
		this.querySignal.set(query);
		this.activeIndexSignal.set(0);
	}

	public clear(): void
	{
		this.setQuery('');
	}

	public moveActive(delta: number): void
	{
		const last = Math.max(0, this.flatResults().length - 1);
		this.activeIndexSignal.update(index => Math.min(Math.max(index + delta, 0), last));
	}

	public openActive(): boolean
	{
		const result = this.flatResults()[this.activeIndexSignal()];
		if (!result) {
			return false;
		}
		void this.navigation.navigate(this.pathOf(result));
		return true;
	}

	public pathOf(result: SearchResult): string
	{
		return `${this.sectionOf(result.type)}/${result.id}`;
	}

	private sectionOf(type: SearchResultType): string
	{
		switch (type) {
			case 'item': return 'items';
			case 'recipe': return 'recipes';
			case 'building': return 'buildings';
			default: return 'schematics';
		}
	}

	private sectionType(section: string): SearchResultType | null
	{
		switch (section) {
			case 'items': return 'item';
			case 'recipes': return 'recipe';
			case 'buildings': return 'building';
			case 'schematics': return 'schematic';
			default: return null;
		}
	}

}
