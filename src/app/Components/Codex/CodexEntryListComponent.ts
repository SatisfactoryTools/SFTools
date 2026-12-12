import {Component, ChangeDetectionStrategy, Input} from '@angular/core';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {faChevronLeft} from '@fortawesome/free-solid-svg-icons';
import {GameIconComponent} from '@src/Components/Common/GameIconComponent';
import {CodexEntry} from '@src/Components/Codex/CodexEntry';
import {CodexFilter} from '@src/Components/Codex/CodexFilter';
import {CodexLinkDirective} from '@src/Components/Codex/CodexLinkDirective';
import {CodexNavigation} from '@src/Components/Codex/CodexNavigation';
import {ModFilterComponent} from '@src/Components/Mods/ModFilterComponent';
import {ModLabelComponent} from '@src/Components/Mods/ModLabelComponent';
import {ModFilter} from '@src/Model/Mods/ModFilter';
import {PageModFilter} from '@src/Model/Mods/PageModFilter';

@Component({
	selector: 'codex-entry-list',
	templateUrl: './CodexEntryListComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [CodexLinkDirective, FaIconComponent, GameIconComponent, ModFilterComponent, ModLabelComponent],
	styles: `
		:host {
			display: block;
			container-type: inline-size;
		}
		.filter-chip {
			--bs-btn-padding-y: 0.1rem;
			--bs-btn-padding-x: 0.5rem;
		}
		.entry-grid {
			display: grid;
			grid-template-columns: repeat(auto-fill, minmax(110px, 1fr));
			gap: 0.5rem;
		}
		a.entry {
			display: flex;
			flex-direction: column;
			align-items: center;
			gap: 0.25rem;
			padding: 0.5rem 0.25rem;
			text-align: center;
			text-decoration: none;
			color: var(--bs-body-color);
			min-width: 0;
		}
		a.entry:hover {
			border-color: var(--bs-primary);
		}
		.entry-icons {
			display: flex;
			align-items: center;
			justify-content: center;
			gap: 2px;
			flex: none;
		}
		.entry-text {
			display: flex;
			flex-direction: column;
			align-items: center;
			gap: 0.15rem;
			min-width: 0;
			max-width: 100%;
		}
		.entry-name {
			font-size: 0.85em;
			line-height: 1.2;
			overflow-wrap: anywhere;
		}

		@container (max-width: 480px) {
			.entry-grid {
				grid-template-columns: 1fr;
				gap: 0.25rem;
			}
			a.entry {
				flex-direction: row;
				align-items: center;
				text-align: start;
				gap: 0.5rem;
				padding: 0.25rem 0.5rem;
			}
			.entry-text {
				align-items: flex-start;
			}
			a.entry ::ng-deep img {
				width: 24px;
				height: 24px;
			}
		}
	`,
})
export class CodexEntryListComponent
{

	public readonly faChevronLeft = faChevronLeft;

	@Input({required: true}) public heading = '';
	@Input({required: true}) public entries: CodexEntry[] = [];
	@Input() public filters: ReadonlyArray<CodexFilter> = [];

	public constructor(
		public readonly modFilter: ModFilter,
		private readonly navigation: CodexNavigation,
	)
	{
	}

	public get shownCategories(): Set<string>
	{
		const show = this.navigation.show();
		if (show === null) {
			return new Set(this.filters.filter(filter => filter.defaultOn).map(filter => filter.id));
		}
		return new Set(show.split(',').filter(id => this.filters.some(filter => filter.id === id)));
	}

	public isShown(filter: CodexFilter): boolean
	{
		return this.shownCategories.has(filter.id);
	}

	public countOf(filter: CodexFilter): number
	{
		return this.modFiltered().filter(entry => entry.category === filter.id).length;
	}

	public get hiddenCount(): number
	{
		return this.modFiltered().length - this.visibleEntries.length;
	}

	public toggle(filter: CodexFilter): void
	{
		const shown = this.shownCategories;
		if (shown.has(filter.id)) {
			shown.delete(filter.id);
		} else {
			shown.add(filter.id);
		}
		const isDefault = this.filters.every(candidate => candidate.defaultOn === shown.has(candidate.id));
		void this.navigation.setShow(isDefault ? null : this.filters.filter(candidate => shown.has(candidate.id)).map(candidate => candidate.id).join(',') || 'none');
	}

	public get showModFilter(): boolean
	{
		return this.modFilter instanceof PageModFilter;
	}

	public get visibleEntries(): CodexEntry[]
	{
		const entries = this.modFiltered();
		if (this.filters.length === 0) {
			return entries;
		}
		const shown = this.shownCategories;
		return entries.filter(entry => entry.category === undefined || shown.has(entry.category));
	}

	private modFiltered(): CodexEntry[]
	{
		return this.modFilter.active() ? this.entries.filter(entry => this.modFilter.matches(entry.mod)) : this.entries;
	}

}
