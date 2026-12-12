import {Component, ChangeDetectionStrategy, Input} from '@angular/core';
import {SearchBoxState} from '@src/Model/Search/SearchBoxState';

/** The notes above search results: another version's data loading, where game results come from, a fixed typo. */
@Component({
	selector: 'search-status',
	changeDetection: ChangeDetectionStrategy.Eager,
	template: `
		@if (state.loadingVersionData() && state.borrowedVersionName(); as name) {
			<div class="search-note">
				<span class="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>Loading {{ name }} data&hellip;
			</div>
		} @else if (state.borrowedVersionName() && !state.tooShort() && state.results().length > 0) {
			<div class="search-note">Game results from <strong>{{ state.borrowedVersionName() }}</strong></div>
		}
		@if (state.correctedQuery(); as corrected) {
			<div class="search-note">Showing results for <em class="text-light">{{ corrected }}</em></div>
		}
	`,
	styles: `
		.search-note {
			padding: 0.25rem 1rem;
			font-size: 0.8rem;
			color: #b4c2cf;
		}
	`,
})
export class SearchStatusComponent
{

	@Input({required: true}) public state!: SearchBoxState;

}
