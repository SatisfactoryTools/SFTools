import {AfterViewInit, Component, ElementRef, Input, Output, EventEmitter, ViewChild, ChangeDetectionStrategy} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {BsDropdownModule, BsDropdownDirective} from 'ngx-bootstrap/dropdown';
import {FitViewportDirective} from '@src/Components/Common/FitViewportDirective';
import {FocusOnInitDirective} from '@src/Components/Common/FocusOnInitDirective';
import {GameIconComponent} from '@src/Components/Common/GameIconComponent';
import {ItemPickerOption} from '@src/Components/Common/ItemPickerOption';
import {TextMatcher} from '@src/Model/Search/TextMatcher';
import {ModLabelComponent} from '@src/Components/Mods/ModLabelComponent';

@Component({
	selector: 'item-picker',
	templateUrl: './ItemPickerComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [ModLabelComponent, FormsModule, BsDropdownModule, GameIconComponent, FocusOnInitDirective, FitViewportDirective],
	styles: [`
		.picker-option.highlighted {
			background: rgba(255, 255, 255, 0.1);
			box-shadow: inset 2px 0 0 var(--bs-primary);
		}
		.picker-option.highlighted.active {
			box-shadow: inset 2px 0 0 #fff;
		}
		.picker-menu {
			min-width: min(320px, calc(100vw - 16px));
			max-width: calc(100vw - 16px);
		}
	`],
})
export class ItemPickerComponent implements AfterViewInit
{

	@Input() public options: ItemPickerOption[] = [];
	@Input() public value = '';
	@Input() public placeholder = '- select -';
	/** Opt-in: Tab in the search box closes the menu and emits instead of moving focus (true = Shift+Tab). */
	@Input() public captureTab = false;
	@Output() public valueChange = new EventEmitter<string>();
	@Output() public tabPress = new EventEmitter<boolean>();
	/** Emitted after valueChange when the pick came from Enter, so keyboard flows can move on. */
	@Output() public enterPick = new EventEmitter<string>();

	@ViewChild('searchInput') private searchInput?: ElementRef<HTMLInputElement>;
	@ViewChild('dropdown', {static: true}) private dropdown?: BsDropdownDirective;
	@ViewChild('toggle', {static: true}) private toggle?: ElementRef<HTMLButtonElement>;

	private static nextId = 0;

	public readonly id = `item-picker-${ItemPickerComponent.nextId++}`;
	public readonly listId = `${this.id}-list`;

	public search = '';

	public highlighted = 0;

	public constructor(private readonly matcher: TextMatcher)
	{
	}

	public get selected(): ItemPickerOption | null
	{
		return this.options.find(option => option.value === this.value) ?? null;
	}

	public get filtered(): ItemPickerOption[]
	{
		return this.matcher.rank(this.options, this.search, option => option.label);
	}

	/** The dropdown toggle binds a constant aria-haspopup="true" once; this overrides it after that first binding. */
	public ngAfterViewInit(): void
	{
		this.toggle?.nativeElement.setAttribute('aria-haspopup', 'listbox');
	}

	public open(): void
	{
		this.dropdown?.show();
	}

	public optionId(index: number): string
	{
		return `${this.id}-option-${index}`;
	}

	public select(option: ItemPickerOption, dropdown: BsDropdownDirective): void
	{
		this.value = option.value;
		this.close(dropdown);
		this.valueChange.emit(option.value);
	}

	/** The search box goes away with the menu; without this the focus would drop to the page body. */
	private close(dropdown: BsDropdownDirective): void
	{
		const focusInMenu = document.activeElement === this.searchInput?.nativeElement
			|| document.activeElement?.closest('.dropdown-menu.show') !== null;
		dropdown.hide();
		if (focusInMenu) {
			this.toggle?.nativeElement.focus({preventScroll: true});
		}
	}

	public onSearchChange(search: string): void
	{
		this.search = search;
		this.highlighted = 0;
	}

	/** Keyboard handling lives on the search box; the options are never focused, so the caret stays where the user types. */
	public onSearchKeyDown(event: KeyboardEvent, dropdown: BsDropdownDirective): void
	{
		const options = this.filtered;
		switch (event.key) {
			case 'ArrowDown':
				event.preventDefault();
				this.moveHighlight(1, options.length);
				break;
			case 'ArrowUp':
				event.preventDefault();
				this.moveHighlight(-1, options.length);
				break;
			case 'Home':
				event.preventDefault();
				this.setHighlight(0);
				break;
			case 'End':
				event.preventDefault();
				this.setHighlight(options.length - 1);
				break;
			case 'Enter': {
				event.preventDefault();
				const option = options[this.highlighted];
				if (option) {
					this.select(option, dropdown);
					this.enterPick.emit(option.value);
				}
				break;
			}
			case 'Escape':
				// Only the menu closes; a dialog around the picker stays open until the next Escape.
				event.stopPropagation();
				this.close(dropdown);
				break;
			case 'Tab':
				this.close(dropdown);
				if (this.captureTab) {
					event.preventDefault();
					this.tabPress.emit(event.shiftKey);
				}
				break;
		}
	}

	/** Focused here, once ngx-bootstrap has positioned the body menu: the focusOnInit tick can be lost inside a modal. The ViewChild does not resolve for lazily created pickers, so fall back to the one open menu's search box. */
	public onShown(): void
	{
		this.search = '';
		this.highlighted = Math.max(0, this.filtered.findIndex(option => option.value === this.value));
		// The menu isn't in the DOM the instant onShown fires, and ngx-bootstrap focuses the toggle a frame later - poll briefly to win that race.
		let tries = 0;
		const attempt = () => {
			const input = this.searchInput?.nativeElement
				?? document.querySelector<HTMLInputElement>('.dropdown-menu.show input[type="search"]');
			input?.focus();
			if (tries++ < 5) {
				setTimeout(attempt, 30);
			}
		};
		attempt();
		setTimeout(() => this.scrollHighlightedIntoView(), 60);
	}

	private moveHighlight(step: number, count: number): void
	{
		if (count === 0) {
			return;
		}
		this.setHighlight((this.highlighted + step + count) % count);
	}

	private setHighlight(index: number): void
	{
		this.highlighted = Math.max(0, index);
		this.scrollHighlightedIntoView();
	}

	private scrollHighlightedIntoView(): void
	{
		const menu = this.searchInput?.nativeElement.closest('.dropdown-menu')
			?? document.querySelector('.dropdown-menu.show');
		const option = menu?.querySelectorAll('.picker-option')[this.highlighted];
		option?.scrollIntoView({block: 'nearest'});
	}

}
