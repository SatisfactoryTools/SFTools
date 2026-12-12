import {Injectable} from '@angular/core';
import {InitialsMatch} from '@src/Model/Search/InitialsMatch';
import {SearchFragment} from '@src/Model/Search/SearchFragment';
import {SearchMatch} from '@src/Model/Search/SearchMatch';

@Injectable({providedIn: 'root'})
export class TextMatcher
{

	private static readonly SNIPPET_CONTEXT = 36;
	private static readonly MIN_INITIALS_LENGTH = 2;
	private static readonly MIN_CORRECTED_LENGTH = 4;

	/** British and American spellings both find the game's own one. */
	private static readonly SYNONYMS: ReadonlyArray<readonly [string, string]> = [
		['aluminium', 'aluminum'],
		['sulphur', 'sulfur'],
		['fibre', 'fiber'],
		['colour', 'color'],
		['grey', 'gray'],
		['centre', 'center'],
		['metre', 'meter'],
	];

	public static readonly SCORE_NAME_EXACT = 100;
	public static readonly SCORE_NAME_PREFIX = 80;
	public static readonly SCORE_NAME_SUBSTRING = 60;
	public static readonly SCORE_WORD_START = 12;
	/** Every typed word starts a word of the name ("reinforced plate"). */
	public static readonly SCORE_NAME_WORDS = 64;
	public static readonly SCORE_NAME_INITIALS = 58;
	public static readonly SCORE_NAME_INITIALS_MIN = 46;
	public static readonly SCORE_INITIALS_SKIPPED_WORD = 3;
	/** Below initials on purpose: "rip" means Reinforced Iron Plate far more often than "Grip". */
	public static readonly SCORE_NAME_INSIDE_WORD = 40;
	public static readonly SCORE_DESCRIPTION = 30;
	/** Scaled by how much of the name the query covers, so closer fits win ties; stays below the gap between kinds of match. */
	public static readonly SCORE_COVERAGE = 5;

	public normalize(query: string): string
	{
		return query.trim().toLowerCase().replace(/\s+/g, ' ');
	}

	/** The description is only searched as plain text: initials across a long text would match almost anything. */
	public match(query: string, name: string, description: string | null = null): SearchMatch | null
	{
		const normalized = this.normalize(query);
		if (normalized === '') {
			return {score: TextMatcher.SCORE_NAME_EXACT, nameFragments: [{text: name, match: false}], snippet: null};
		}

		let best: SearchMatch | null = null;
		for (const variant of this.variants(normalized)) {
			const candidate = this.matchNormalized(variant, name, description);
			if (candidate !== null && (best === null || candidate.score > best.score)) {
				best = candidate;
			}
		}
		return best;
	}

	/** Groups scores into kinds of match (exact, whole word, word starts, inside a word, description) - the coverage tie-breakers never cross a tier. */
	public tier(score: number): number
	{
		if (score >= TextMatcher.SCORE_NAME_EXACT) return 4;
		if (score >= TextMatcher.SCORE_NAME_SUBSTRING + TextMatcher.SCORE_WORD_START) return 3;
		if (score >= TextMatcher.SCORE_NAME_INITIALS_MIN) return 2;
		if (score >= TextMatcher.SCORE_NAME_INSIDE_WORD) return 1;
		return 0;
	}

	public score(query: string, name: string, description: string | null = null): number | null
	{
		return this.match(query, name, description)?.score ?? null;
	}

	public matches(query: string, name: string, description: string | null = null): boolean
	{
		return this.match(query, name, description) !== null;
	}

	/** Keeps the original order - for lists sorted by something other than relevance. */
	public filter<T>(items: readonly T[], query: string, nameOf: (item: T) => string): T[]
	{
		return this.normalize(query) === '' ? [...items] : items.filter(item => this.matches(query, nameOf(item)));
	}

	/** Best matches first; equal scores keep their original order. */
	public rank<T>(items: readonly T[], query: string, nameOf: (item: T) => string): T[]
	{
		return this.normalize(query) === '' ? [...items] : this.rankBy(items, item => this.score(query, nameOf(item)));
	}

	public rankBy<T>(items: readonly T[], scoreOf: (item: T) => number | null): T[]
	{
		return items
			.map((item, index) => ({item, index, score: scoreOf(item)}))
			.filter((entry): entry is {item: T; index: number; score: number} => entry.score !== null)
			.sort((a, b) => b.score - a.score || a.index - b.index)
			.map(entry => entry.item);
	}

	/** The words a typo can be corrected to, from names that are searched. */
	public words(text: string): string[]
	{
		return [...text.toLowerCase().matchAll(/[a-z0-9]+/g)]
			.map(match => match[0])
			.filter(word => word.length >= TextMatcher.MIN_CORRECTED_LENGTH);
	}

	/**
	 * Only for a search that found nothing: each typed word that starts no known word is swapped for a known word one
	 * typo away ("moduler" → "modular"). Null when there is nothing to correct.
	 */
	public correct(query: string, vocabulary: ReadonlySet<string>): string | null
	{
		const tokens = this.normalize(query).split(' ').filter(token => token !== '');
		let changed = false;
		const corrected = tokens.map(token => {
			if (token.length < TextMatcher.MIN_CORRECTED_LENGTH || this.startsKnownWord(token, vocabulary)) {
				return token;
			}
			const replacement = this.closestWord(token, vocabulary);
			if (replacement === null) {
				return token;
			}
			changed = true;
			return replacement;
		});
		return changed ? corrected.join(' ') : null;
	}

	public highlight(text: string, query: string): SearchFragment[]
	{
		const lower = text.toLowerCase();
		const ranges: [number, number][] = [];
		let position = 0;
		for (let index = lower.indexOf(query); index >= 0 && query !== ''; index = lower.indexOf(query, position)) {
			ranges.push([index, query.length]);
			position = index + query.length;
		}
		return this.highlightRanges(text, ranges);
	}

	private matchNormalized(query: string, name: string, description: string | null): SearchMatch | null
	{
		const normalizedName = name.toLowerCase();
		if (normalizedName === query) {
			return {score: TextMatcher.SCORE_NAME_EXACT, nameFragments: this.highlight(name, query), snippet: null};
		}
		const coverage = TextMatcher.SCORE_COVERAGE * Math.min(1, query.length / name.length);
		if (normalizedName.startsWith(query)) {
			return {score: TextMatcher.SCORE_NAME_PREFIX + coverage, nameFragments: this.highlight(name, query), snippet: null};
		}
		const index = normalizedName.indexOf(query);
		if (index >= 0 && !/[a-z0-9]/i.test(name[index - 1])) {
			return {score: TextMatcher.SCORE_NAME_SUBSTRING + TextMatcher.SCORE_WORD_START + coverage, nameFragments: this.highlight(name, query), snippet: null};
		}

		const candidates: SearchMatch[] = [];
		const words = this.matchWords(query, name);
		if (words !== null) {
			candidates.push({
				score: TextMatcher.SCORE_NAME_WORDS + coverage,
				nameFragments: this.highlightRanges(name, words),
				snippet: null,
			});
		}
		const initials = this.matchInitials(query, name);
		if (initials !== null) {
			candidates.push({
				score: Math.max(
					TextMatcher.SCORE_NAME_INITIALS_MIN,
					TextMatcher.SCORE_NAME_INITIALS - initials.skippedWords * TextMatcher.SCORE_INITIALS_SKIPPED_WORD,
				) + TextMatcher.SCORE_COVERAGE * initials.positions.length / initials.wordCount,
				nameFragments: this.highlightRanges(name, initials.positions.map(position => [position, 1])),
				snippet: null,
			});
		}
		if (index >= 0) {
			candidates.push({score: TextMatcher.SCORE_NAME_INSIDE_WORD + coverage, nameFragments: this.highlight(name, query), snippet: null});
		}
		if (candidates.length > 0) {
			return candidates.reduce((best, candidate) => candidate.score > best.score ? candidate : best);
		}

		if (description !== null) {
			const descriptionIndex = description.toLowerCase().indexOf(query);
			if (descriptionIndex >= 0) {
				return {
					score: TextMatcher.SCORE_DESCRIPTION,
					nameFragments: [{text: name, match: false}],
					snippet: this.snippet(description, descriptionIndex, query.length),
				};
			}
		}
		return null;
	}

	/** The query as typed plus its other spellings; a half-typed "alumini" already counts as "aluminium". */
	private variants(query: string): string[]
	{
		const variants = [query];
		TextMatcher.SYNONYMS.forEach(([british, american]) => {
			[[british, american], [american, british]].forEach(([from, to]) => {
				const shared = this.sharedPrefixLength(from, to);
				const tokens = query.split(' ');
				let changed = false;
				const swapped = tokens.map(token => {
					if (token.includes(from)) {
						changed = true;
						return token.split(from).join(to);
					}
					if (token.length > shared && from.startsWith(token) && !to.startsWith(token)) {
						changed = true;
						return to;
					}
					return token;
				});
				if (changed) {
					variants.push(swapped.join(' '));
				}
			});
		});
		return variants;
	}

	/** Word order is free and words may be half typed: each typed word has to start a different word of the name. */
	private matchWords(query: string, name: string): [number, number][] | null
	{
		const tokens = query.split(' ').filter(token => token !== '');
		if (tokens.length < 2) {
			return null;
		}
		const words = [...name.matchAll(/[a-z0-9]+/gi)].map(word => ({index: word.index, text: word[0].toLowerCase()}));
		const used = new Set<number>();
		const ranges: [number, number][] = [];
		// Longest first, so "iron" cannot take the word "ironclad" from a later "ironc".
		for (const token of [...tokens].sort((a, b) => b.length - a.length)) {
			const plain = token.replace(/[^a-z0-9]/g, '');
			const word = words.findIndex((candidate, wordIndex) => !used.has(wordIndex) && plain !== '' && candidate.text.startsWith(plain));
			if (word < 0) {
				return null;
			}
			used.add(word);
			ranges.push([words[word].index, plain.length]);
		}
		return ranges.sort((a, b) => a[0] - b[0]);
	}

	/** Any word may start the acronym ("hef" finds "Alternate: Heavy Encased Frame"); every word passed over lowers the score. */
	private matchInitials(query: string, name: string): InitialsMatch | null
	{
		const words = [...name.matchAll(/[a-z0-9]+/gi)];
		if (query.length < TextMatcher.MIN_INITIALS_LENGTH || query.length > words.length || /[^a-z0-9]/.test(query)) {
			return null;
		}

		let best: InitialsMatch | null = null;
		for (let start = 0; start <= words.length - query.length; start++) {
			const candidate = this.matchInitialsFrom(query, words, start);
			if (candidate !== null && (best === null || candidate.skippedWords < best.skippedWords)) {
				best = candidate;
			}
		}
		return best;
	}

	private matchInitialsFrom(query: string, words: RegExpExecArray[], start: number): InitialsMatch | null
	{
		const positions: number[] = [];
		let skippedWords = start;
		let wordIndex = start;
		for (const char of query) {
			while (wordIndex < words.length && words[wordIndex][0][0].toLowerCase() !== char) {
				if (positions.length === 0) {
					return null;
				}
				wordIndex++;
				skippedWords++;
			}
			if (wordIndex >= words.length) {
				return null;
			}
			positions.push(words[wordIndex].index);
			wordIndex++;
		}
		return {positions, skippedWords, wordCount: words.length};
	}

	private startsKnownWord(token: string, vocabulary: ReadonlySet<string>): boolean
	{
		if (vocabulary.has(token)) {
			return true;
		}
		for (const word of vocabulary) {
			if (word.startsWith(token)) {
				return true;
			}
		}
		return false;
	}

	/** Same-length words first (a swapped or wrong letter), then one letter more or less. */
	private closestWord(token: string, vocabulary: ReadonlySet<string>): string | null
	{
		let best: string | null = null;
		for (const word of vocabulary) {
			if (Math.abs(word.length - token.length) > 1 || !this.withinOneEdit(token, word)) {
				continue;
			}
			if (best === null || (word.length === token.length && best.length !== token.length) || (word.length === best.length && word < best)) {
				best = word;
			}
		}
		return best;
	}

	/** One insertion, deletion, substitution or swap of two neighbouring letters. */
	private withinOneEdit(a: string, b: string): boolean
	{
		if (a === b) {
			return true;
		}
		if (a.length === b.length) {
			const diffs: number[] = [];
			for (let i = 0; i < a.length; i++) {
				if (a[i] !== b[i]) {
					diffs.push(i);
					if (diffs.length > 2) return false;
				}
			}
			return diffs.length === 1
				|| (diffs.length === 2 && diffs[1] === diffs[0] + 1 && a[diffs[0]] === b[diffs[1]] && a[diffs[1]] === b[diffs[0]]);
		}
		const [shorter, longer] = a.length < b.length ? [a, b] : [b, a];
		let i = 0;
		while (i < shorter.length && shorter[i] === longer[i]) {
			i++;
		}
		return shorter.slice(i) === longer.slice(i + 1);
	}

	private sharedPrefixLength(a: string, b: string): number
	{
		let length = 0;
		while (length < a.length && a[length] === b[length]) {
			length++;
		}
		return length;
	}

	private highlightRanges(text: string, ranges: [number, number][]): SearchFragment[]
	{
		const fragments: SearchFragment[] = [];
		let cursor = 0;
		[...ranges].sort((a, b) => a[0] - b[0]).forEach(([start, length]) => {
			if (start < cursor) {
				return;
			}
			if (start > cursor) {
				fragments.push({text: text.slice(cursor, start), match: false});
			}
			fragments.push({text: text.slice(start, start + length), match: true});
			cursor = start + length;
		});
		if (cursor < text.length) {
			fragments.push({text: text.slice(cursor), match: false});
		}
		return fragments;
	}

	private snippet(description: string, index: number, length: number): SearchFragment[]
	{
		const start = Math.max(0, index - TextMatcher.SNIPPET_CONTEXT);
		const end = Math.min(description.length, index + length + TextMatcher.SNIPPET_CONTEXT * 2);

		const fragments: SearchFragment[] = [];
		const prefix = (start > 0 ? '…' : '') + this.flattenWhitespace(description.slice(start, index));
		if (prefix !== '') {
			fragments.push({text: prefix, match: false});
		}
		fragments.push({text: this.flattenWhitespace(description.slice(index, index + length)), match: true});
		const suffix = this.flattenWhitespace(description.slice(index + length, end)) + (end < description.length ? '…' : '');
		if (suffix !== '') {
			fragments.push({text: suffix, match: false});
		}
		return fragments;
	}

	private flattenWhitespace(text: string): string
	{
		return text.replace(/\s+/g, ' ');
	}

}
