import {AfterViewChecked, ChangeDetectionStrategy, Component, ElementRef, HostListener, ViewChild, signal} from '@angular/core';
import {NgTemplateOutlet} from '@angular/common';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {faChevronDown, faChevronRight} from '@fortawesome/free-solid-svg-icons';
import {ContextMenuItem} from '@src/Components/Planner/ContextMenu/ContextMenuItem';
import {ContextMenuSize} from '@src/Components/Planner/ContextMenu/ContextMenuSize';
import {PlannerContextMenu} from '@src/Components/Planner/ContextMenu/PlannerContextMenu';
import {PlannerContextMenuService} from '@src/Components/Planner/ContextMenu/PlannerContextMenuService';
import {HotkeyService} from '@src/Model/Hotkeys/HotkeyService';

@Component({
	selector: 'planner-context-menu',
	templateUrl: './PlannerContextMenuComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [FaIconComponent, NgTemplateOutlet],
	styles: [`
		.menu-hotkey {
			margin-left: auto;
			padding-left: 1.5rem;
			font-size: 0.8em;
			color: var(--sf-muted);
		}
		.dropdown-item:hover .menu-hotkey { color: #fff; }
		.dropdown-item:disabled .menu-hotkey { color: #55687a; }
		.menu-chevron { margin-left: auto; padding-left: 1.5rem; font-size: 0.75em; color: #7d92a5; box-sizing: content-box; }
		.menu-nested { padding-left: 2.25rem; }
		@media (pointer: coarse) {
			.menu-hotkey { display: none; }
		}
	`],
})
export class PlannerContextMenuComponent implements AfterViewChecked
{

	private static readonly MARGIN = 4;

	@ViewChild('menuElement') private menuElement?: ElementRef<HTMLElement>;

	private readonly sizeSignal = signal<ContextMenuSize | null>(null);
	public readonly size = this.sizeSignal.asReadonly();

	private measuredMenu: PlannerContextMenu | null = null;

	private focusPending = false;

	private readonly openGroupSignal = signal<{menu: PlannerContextMenu; label: string} | null>(null);

	public readonly faChevronDown = faChevronDown;
	public readonly faChevronRight = faChevronRight;

	public constructor(
		public readonly contextMenu: PlannerContextMenuService,
		public readonly hotkeys: HotkeyService,
		private readonly elementRef: ElementRef<HTMLElement>,
	)
	{
	}

	public get left(): number
	{
		return this.clamp(this.contextMenu.position().x, this.size()?.width ?? 0, window.innerWidth);
	}

	public get top(): number
	{
		return this.clamp(this.contextMenu.position().y, this.size()?.height ?? 0, window.innerHeight);
	}

	public get maxHeight(): number
	{
		return window.innerHeight - 2 * PlannerContextMenuComponent.MARGIN;
	}

	/** Setting the size signal schedules one more check, in which the measurement matches and nothing changes - no loop. */
	public ngAfterViewChecked(): void
	{
		const menu = this.contextMenu.menu();
		const element = this.menuElement?.nativeElement;
		if (!menu || !element) {
			if (this.measuredMenu !== null) {
				this.measuredMenu = null;
				this.sizeSignal.set(null);
			}
			return;
		}
		const size: ContextMenuSize = {width: element.offsetWidth, height: element.offsetHeight};
		const current = this.size();
		const fresh = this.measuredMenu !== menu;
		if (fresh || !current || current.width !== size.width || current.height !== size.height) {
			this.measuredMenu = menu;
			this.sizeSignal.set(size);
		}
		if (fresh) {
			this.focusPending = this.contextMenu.keyboardOpened;
		} else if (this.focusPending) {
			// Not on the first pass: the menu stays invisible until it is measured, and an invisible button takes no focus.
			this.focusPending = false;
			this.items(element)[0]?.focus();
		}
	}

	/** Opened from the keyboard, the menu is walked with the arrows; Enter and Space press the focused button. */
	public onMenuKeyDown(event: KeyboardEvent): void
	{
		const element = this.menuElement?.nativeElement;
		if (!element) {
			return;
		}
		const items = this.items(element);
		const index = items.indexOf(document.activeElement as HTMLElement);
		let next: number | null = null;
		switch (event.key) {
			case 'ArrowDown':
				next = index < 0 ? 0 : (index + 1) % items.length;
				break;
			case 'ArrowUp':
				next = index < 0 ? items.length - 1 : (index - 1 + items.length) % items.length;
				break;
			case 'Home':
				next = 0;
				break;
			case 'End':
				next = items.length - 1;
				break;
			case 'Escape':
				event.preventDefault();
				event.stopPropagation();
				this.contextMenu.restoreFocus();
				this.contextMenu.close();
				return;
			case 'Enter':
			case ' ':
				event.stopPropagation();
				return;
			default:
				return;
		}
		event.preventDefault();
		event.stopPropagation();
		items[next]?.focus();
	}

	public applicable(item: ContextMenuItem): ContextMenuItem[]
	{
		return (item.children ?? []).filter(child => !child.disabled);
	}

	public isOpen(menu: PlannerContextMenu, item: ContextMenuItem): boolean
	{
		const open = this.openGroupSignal();
		return open !== null && open.menu === menu && open.label === item.label;
	}

	public toggle(menu: PlannerContextMenu, item: ContextMenuItem): void
	{
		this.openGroupSignal.set(this.isOpen(menu, item) ? null : {menu, label: item.label});
	}

	public run(item: ContextMenuItem): void
	{
		if (item.disabled) {
			return;
		}
		if (this.contextMenu.keyboardOpened) {
			this.contextMenu.restoreFocus();
		}
		this.contextMenu.close();
		item.action();
	}

	/** A touch never reaches the mousedown above while the finger is down, so a touch anywhere outside closes the menu too. */
	@HostListener('document:mousedown', ['$event'])
	@HostListener('document:touchstart', ['$event'])
	public onDocumentMouseDown(event: MouseEvent | TouchEvent): void
	{
		if (!this.contextMenu.menu()) {
			return;
		}
		if (this.elementRef.nativeElement.contains(event.target as globalThis.Node)) {
			return;
		}
		this.contextMenu.close();
	}

	/** Any key closes the menu, not just Escape: hotkeys act on the selection, which need not be what was right-clicked. */
	@HostListener('document:keydown')
	public onKeyDown(): void
	{
		if (this.contextMenu.keyboardOpened && this.elementRef.nativeElement.contains(document.activeElement)) {
			this.contextMenu.restoreFocus();
		}
		this.contextMenu.close();
	}

	private items(menu: HTMLElement): HTMLElement[]
	{
		return Array.from(menu.querySelectorAll<HTMLElement>('button.dropdown-item:not(:disabled)'));
	}

	private clamp(position: number, extent: number, viewport: number): number
	{
		const margin = PlannerContextMenuComponent.MARGIN;
		return Math.max(margin, Math.min(position, viewport - extent - margin));
	}

}
