import {Component, ChangeDetectionStrategy, ElementRef, ViewChild, computed} from '@angular/core';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {faMagnifyingGlass} from '@fortawesome/free-solid-svg-icons';
import {FitViewportDirective} from '@src/Components/Common/FitViewportDirective';
import {SearchResultListComponent} from '@src/Components/Common/SearchResultListComponent';
import {SearchStatusComponent} from '@src/Components/Common/SearchStatusComponent';
import {HotkeyService} from '@src/Model/Hotkeys/HotkeyService';
import {SearchBoxState} from '@src/Model/Search/SearchBoxState';
import {SearchResult} from '@src/Model/Search/SearchResult';
import {SearchKeyNavigation} from '@src/Model/Search/SearchKeyNavigation';

@Component({
	selector: 'navbar-search',
	templateUrl: './NavbarSearchComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [FaIconComponent, SearchResultListComponent, SearchStatusComponent, FitViewportDirective],
	providers: [SearchBoxState],
	styles: `
		:host { display: block; }
		.search-icon {
			position: absolute;
			left: 0.7rem;
			top: 50%;
			transform: translateY(-50%);
			pointer-events: none;
			color: var(--sf-muted);
		}
		input {
			padding-left: 2.1rem;
			padding-right: 4.5rem;
		}
		.search-shortcut {
			position: absolute;
			right: 0.6rem;
			top: 50%;
			transform: translateY(-50%);
			pointer-events: none;
			font-size: 0.7rem;
			padding: 0.1rem 0.35rem;
			background: #1b2631;
			border: 1px solid #3a4958;
			color: #b4c2cf;
			font-family: inherit;
		}
		@media (pointer: coarse) {
			.search-shortcut {
				display: none;
			}
		}
	`,
})
export class NavbarSearchComponent
{

	public readonly faMagnifyingGlass = faMagnifyingGlass;

	public showResults = false;

	@ViewChild('searchInput') private searchInput: ElementRef<HTMLInputElement> | undefined;

	public readonly shortcutLabel = computed(() => this.hotkeys.label('app.search'));

	public readonly ariaShortcut = computed(() => this.hotkeys.ariaShortcut('app.search'));

	public constructor(
		public readonly state: SearchBoxState,
		private readonly elementRef: ElementRef<HTMLElement>,
		private readonly hotkeys: HotkeyService,
	)
	{
	}

	public focus(): void
	{
		this.searchInput?.nativeElement.focus();
		this.searchInput?.nativeElement.select();
	}

	protected onFocus(): void
	{
		this.state.prepare();
		this.showResults = true;
	}

	protected onBlur(): void
	{
		// Delayed so a click on a result still lands before the list hides.
		setTimeout(() => { this.showResults = false; }, 200);
	}

	protected onInput(event: Event): void
	{
		this.state.setQuery((event.target as HTMLInputElement).value);
		this.showResults = true;
	}

	protected onKeydown(event: KeyboardEvent): void
	{
		if (SearchKeyNavigation.handle(event, this.state, this.elementRef.nativeElement)) {
			this.showResults = false;
			this.searchInput?.nativeElement.blur();
		} else if (event.key === 'Escape') {
			this.showResults = false;
		}
	}

	protected openInNewTab(result: SearchResult): void
	{
		this.state.openInNewTab(result);
	}

	protected open(result: SearchResult): void
	{
		this.showResults = false;
		this.state.open(result);
	}

}
