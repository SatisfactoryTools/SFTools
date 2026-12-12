import {Component, ChangeDetectionStrategy, ChangeDetectorRef, ElementRef, HostListener, OnDestroy, ViewChild} from '@angular/core';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {faMagnifyingGlass, faXmark} from '@fortawesome/free-solid-svg-icons';
import {FitViewportDirective} from '@src/Components/Common/FitViewportDirective';
import {HotkeyBlockDirective} from '@src/Components/Common/HotkeyBlockDirective';
import {SearchResultListComponent} from '@src/Components/Common/SearchResultListComponent';
import {SearchStatusComponent} from '@src/Components/Common/SearchStatusComponent';
import {SearchBoxState} from '@src/Model/Search/SearchBoxState';
import {SearchResult} from '@src/Model/Search/SearchResult';
import {SearchKeyNavigation} from '@src/Model/Search/SearchKeyNavigation';

@Component({
	selector: 'mobile-search',
	templateUrl: './MobileSearchComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [FaIconComponent, SearchResultListComponent, SearchStatusComponent, FitViewportDirective, HotkeyBlockDirective],
	providers: [SearchBoxState],
	styles: `
		.search-screen {
			position: fixed;
			inset: 0;
			z-index: 1065;
			background: var(--bs-body-bg);
			display: flex;
			flex-direction: column;
		}
		.search-bar {
			background: var(--sf-orange-dark);
			padding: 0.5rem;
		}
		.search-results {
			flex: 1 1 auto;
			overflow-y: auto;
			overscroll-behavior: contain;
			-webkit-overflow-scrolling: touch;
		}
	`,
})
export class MobileSearchComponent implements OnDestroy
{

	public readonly faMagnifyingGlass = faMagnifyingGlass;
	public readonly faXmark = faXmark;

	public visible = false;

	@ViewChild('searchInput') private searchInput: ElementRef<HTMLInputElement> | undefined;

	public constructor(
		public readonly state: SearchBoxState,
		private readonly changeDetector: ChangeDetectorRef,
		private readonly elementRef: ElementRef<HTMLElement>,
	)
	{
	}

	public ngOnDestroy(): void
	{
		this.releaseBody();
	}

	public show(): void
	{
		this.state.clear();
		this.state.prepare();
		this.visible = true;
		// Rendered right away, not on the next tick: the focus must happen inside the tap gesture, which is what brings the on-screen keyboard up.
		this.changeDetector.detectChanges();
		this.searchInput?.nativeElement.focus();
		document.body.style.overflow = 'hidden';
	}

	public hide(): void
	{
		this.visible = false;
		this.state.clear();
		this.releaseBody();
	}

	@HostListener('document:keydown.escape')
	protected onEscape(): void
	{
		if (this.visible) {
			this.hide();
		}
	}

	protected onInput(event: Event): void
	{
		this.state.setQuery((event.target as HTMLInputElement).value);
	}

	protected onKeydown(event: KeyboardEvent): void
	{
		if (SearchKeyNavigation.handle(event, this.state, this.elementRef.nativeElement)) {
			this.visible = false;
			this.releaseBody();
		}
	}

	protected openInNewTab(result: SearchResult): void
	{
		this.state.openInNewTab(result);
	}

	protected open(result: SearchResult): void
	{
		this.visible = false;
		this.releaseBody();
		this.state.open(result);
	}

	private releaseBody(): void
	{
		document.body.style.overflow = '';
	}

}
