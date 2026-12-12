import {Component, ChangeDetectionStrategy, EventEmitter, Input, Output} from '@angular/core';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {faBolt, faCircleQuestion, faCodeBranch, faDiagramProject, faFileLines, faFolder, faSliders} from '@fortawesome/free-solid-svg-icons';
import {GameIconComponent} from '@src/Components/Common/GameIconComponent';
import {HotkeyService} from '@src/Model/Hotkeys/HotkeyService';
import {SearchFragmentsComponent} from '@src/Components/Common/SearchFragmentsComponent';
import {SearchResult} from '@src/Model/Search/SearchResult';
import {SearchResultType} from '@src/Model/Search/SearchResultType';
import {SearchNavigator} from '@src/Model/Search/SearchNavigator';

@Component({
	selector: 'search-result-list',
	templateUrl: './SearchResultListComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [FaIconComponent, GameIconComponent, SearchFragmentsComponent],
	styles: `
		:host {
			display: block;
		}
		.search-result {
			background: transparent;
			color: var(--bs-body-color);
		}
		.search-kind {
			font-size: 0.7rem;
			letter-spacing: 0.03em;
		}
		.search-panel-note {
			font-size: 0.7rem;
		}
		.search-key {
			font-size: 0.7rem;
			padding: 0.1rem 0.35rem;
			background: #1b2631;
			border: 1px solid #3a4958;
			color: #dfe5ec;
			white-space: nowrap;
			font-family: inherit;
		}
		.search-result.highlighted {
			background: rgba(255, 255, 255, 0.1);
			box-shadow: inset 2px 0 0 var(--bs-primary);
		}
	`,
})
export class SearchResultListComponent
{

	public readonly faDiagramProject = faDiagramProject;
	public readonly faFolder = faFolder;
	public readonly faCircleQuestion = faCircleQuestion;
	public readonly faCodeBranch = faCodeBranch;
	public readonly faFileLines = faFileLines;
	public readonly faSliders = faSliders;
	public readonly faBolt = faBolt;

	public static readonly KIND_LABELS: Record<SearchResultType, string> = {
		plan: 'Plan',
		folder: 'Folder',
		item: 'Item',
		recipe: 'Recipe',
		building: 'Building',
		schematic: 'Schematic',
		version: 'Version',
		article: 'Help',
		page: 'Page',
		setting: 'Setting',
		action: 'Action',
	};

	@Input({required: true}) public results: SearchResult[] = [];

	@Input() public active: SearchResult | null = null;

	@Input() public large = false;

	@Output() public readonly select = new EventEmitter<SearchResult>();

	@Output() public readonly highlight = new EventEmitter<SearchResult>();

	/** Ctrl/middle click on a codex or help result: its full page in a new tab. */
	@Output() public readonly openInNewTab = new EventEmitter<SearchResult>();

	public constructor(
		private readonly hotkeys: HotkeyService,
		private readonly navigator: SearchNavigator,
	)
	{
	}

	public opensInPanel(result: SearchResult): boolean
	{
		return this.navigator.opensInPanel(result);
	}

	protected onClick(event: MouseEvent, result: SearchResult): void
	{
		if ((event.ctrlKey || event.metaKey) && this.hasPage(result)) {
			this.openInNewTab.emit(result);
			return;
		}
		this.select.emit(result);
	}

	protected onMouseDown(event: MouseEvent): void
	{
		// Middle button: no autoscroll, and the search box keeps focus until auxclick.
		if (event.button === 1) {
			event.preventDefault();
		}
	}

	protected onAuxClick(event: MouseEvent, result: SearchResult): void
	{
		if (event.button === 1 && this.hasPage(result)) {
			event.preventDefault();
			this.openInNewTab.emit(result);
		}
	}

	private hasPage(result: SearchResult): boolean
	{
		return result.type === 'article' || ['item', 'recipe', 'building', 'schematic'].includes(result.type);
	}

	public keyLabel(result: SearchResult): string
	{
		return this.hotkeys.label(result.hotkey);
	}

	public kindLabel(result: SearchResult): string
	{
		return result.kindLabel ?? SearchResultListComponent.KIND_LABELS[result.type];
	}

}
