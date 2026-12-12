import {Injectable, computed, signal} from '@angular/core';
import {SearchNavigator} from '@src/Model/Search/SearchNavigator';
import {SearchResult} from '@src/Model/Search/SearchResult';
import {SearchService} from '@src/Model/Search/SearchService';
import {SearchVersionSource} from '@src/Model/Search/SearchVersionSource';

@Injectable()
export class SearchBoxState
{

	private readonly querySignal = signal('');
	public readonly query = this.querySignal.asReadonly();

	private readonly activeIndexSignal = signal(0);
	public readonly activeIndex = this.activeIndexSignal.asReadonly();

	/** A typo fallback runs only when the query as typed finds nothing. */
	private readonly outcome = computed<{results: SearchResult[]; correctedQuery: string | null}>(() => {
		const query = this.querySignal();
		const results = this.searchService.searchFlat(query);
		if (results.length > 0) {
			return {results, correctedQuery: null};
		}
		const corrected = this.searchService.correct(query);
		return corrected === null
			? {results, correctedQuery: null}
			: {results: this.searchService.searchFlat(corrected), correctedQuery: corrected};
	});

	public readonly results = computed<SearchResult[]>(() => this.outcome().results);

	public readonly correctedQuery = computed<string | null>(() => this.outcome().results.length > 0 ? this.outcome().correctedQuery : null);

	/** The version whose game data a version-less page searches, for the "from X" note. */
	public readonly borrowedVersionName = computed<string | null>(() => this.versionSource.borrowed() ? this.versionSource.version()?.name ?? null : null);

	public readonly loadingVersionData = computed(() => this.versionSource.loading());

	public readonly activeResult = computed<SearchResult | null>(
		() => this.results()[this.activeIndexSignal()] ?? null,
	);

	public readonly tooShort = computed(
		() => this.querySignal().trim().length < SearchService.MIN_QUERY_LENGTH,
	);

	public constructor(
		private readonly searchService: SearchService,
		private readonly navigator: SearchNavigator,
		private readonly versionSource: SearchVersionSource,
	)
	{
	}

	/** On focus, so another version's data is on its way before the first letter is typed. */
	public prepare(): void
	{
		this.versionSource.request();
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
		const last = Math.max(0, this.results().length - 1);
		this.activeIndexSignal.update(index => Math.min(Math.max(index + delta, 0), last));
	}

	public setActiveResult(result: SearchResult): void
	{
		const index = this.results().indexOf(result);
		if (index >= 0) {
			this.activeIndexSignal.set(index);
		}
	}

	public openActive(fullPage = false): boolean
	{
		const result = this.activeResult();
		if (result === null) {
			return false;
		}
		this.open(result, fullPage);
		return true;
	}

	public open(result: SearchResult, fullPage = false): void
	{
		this.clear();
		this.navigator.open(result, fullPage);
	}

	/** Ctrl/middle click on a codex or help result. */
	public openInNewTab(result: SearchResult): void
	{
		this.clear();
		this.navigator.openFullPage(result);
	}

}
