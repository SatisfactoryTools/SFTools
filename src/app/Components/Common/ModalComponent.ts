import {AfterViewInit, Component, ChangeDetectionStrategy, ElementRef, EventEmitter, HostListener, Input, OnDestroy, OnInit, Output, ViewChild} from '@angular/core';
import {ModalStackService} from '@src/Components/Common/ModalStackService';
import {HotkeyBlockDirective} from '@src/Components/Common/HotkeyBlockDirective';

/** The backdrop every dialog shares; the dialog projects its own card. */
@Component({
	selector: 'app-modal',
	templateUrl: './ModalComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [HotkeyBlockDirective],
	styles: `
		.modal-backdrop-shell {
			position: fixed;
			inset: 0;
			display: flex;
			align-items: center;
			justify-content: center;
			background: rgba(0, 0, 0, 0.5);
		}
		.modal-backdrop-shell:focus-visible {
			outline: 0 !important;
		}
		.modal-backdrop-shell.padded {
			padding: 1rem;
		}
		/* Lays the card out as the backdrop's own flex child, so percentage widths still resolve against the backdrop. */
		.modal-content-shell {
			display: contents;
		}
		/* Phones: a sheet along the bottom edge, in thumb reach. */
		@media (max-width: 575.98px) {
			.modal-backdrop-shell.sheet-on-phone {
				align-items: flex-end;
			}
		}
	`,
})
export class ModalComponent implements OnInit, AfterViewInit, OnDestroy
{

	@Input() public zIndex = 1070;
	@Input() public padded = false;
	@Input() public sheetOnPhone = false;
	@Input() public closeOnBackdrop = true;
	@Input() public closeOnEscape = true;
	/** Off for dialogs holding body-attached dropdowns: those close on a document click, which must reach the document. */
	@Input() public isolateClicks = true;

	@Output() public readonly dismiss = new EventEmitter<void>();

	@ViewChild('shell', {static: true}) private shell!: ElementRef<HTMLElement>;

	private static readonly FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"]), [contenteditable="true"]';
	private static readonly FIELDS = 'input:not([disabled]):not([type="hidden"]):not([readonly]), select:not([disabled]), textarea:not([disabled]):not([readonly])';
	/** Body-attached menus and tooltips opened from inside the dialog live outside it in the DOM. */
	private static readonly BODY_OVERLAYS = 'bs-dropdown-container, .dropdown-menu, .tooltip, .popover, planner-context-menu';
	private static nextId = 0;

	private previousFocus: Element | null = null;
	private focusTimer: ReturnType<typeof setTimeout> | null = null;

	public constructor(private readonly stack: ModalStackService)
	{
	}

	public ngOnInit(): void
	{
		this.previousFocus = document.activeElement;
		this.stack.push(this);
	}

	public ngAfterViewInit(): void
	{
		this.labelDialog();
		// Deferred so a field the dialog focuses itself (focusOnInit, autofocus) keeps the focus.
		this.focusTimer = setTimeout(() => {
			this.focusTimer = null;
			const active = document.activeElement;
			if (!this.contains(active) && !active?.closest(ModalComponent.BODY_OVERLAYS)) {
				this.focusFirst();
			}
		});
	}

	public ngOnDestroy(): void
	{
		if (this.focusTimer !== null) {
			clearTimeout(this.focusTimer);
		}
		this.stack.remove(this);
		const active = document.activeElement;
		const focusLeftHere = active === null || active === document.body || this.contains(active) || !active.isConnected;
		if (focusLeftHere && this.previousFocus instanceof HTMLElement && this.previousFocus.isConnected) {
			this.previousFocus.focus({preventScroll: true});
		}
	}

	@HostListener('document:keydown.escape')
	public onEscape(): void
	{
		if (this.closeOnEscape && this.stack.isTop(this)) {
			this.dismiss.emit();
		}
	}

	@HostListener('document:keydown', ['$event'])
	public onKeydown(event: KeyboardEvent): void
	{
		if (event.key !== 'Tab' || !this.stack.isTop(this)) {
			return;
		}
		const active = document.activeElement;
		if (active instanceof Element && !this.contains(active) && active.closest(ModalComponent.BODY_OVERLAYS)) {
			return;
		}
		const focusable = this.focusable();
		if (focusable.length === 0) {
			event.preventDefault();
			this.shell.nativeElement.focus();
			return;
		}
		const first = focusable[0];
		const last = focusable[focusable.length - 1];
		if (!this.contains(active)) {
			event.preventDefault();
			(event.shiftKey ? last : first).focus();
		} else if (event.shiftKey && (active === first || active === this.shell.nativeElement)) {
			event.preventDefault();
			last.focus();
		} else if (!event.shiftKey && active === last) {
			event.preventDefault();
			first.focus();
		}
	}

	private contains(element: Element | null): boolean
	{
		return element !== null && this.shell.nativeElement.contains(element);
	}

	private focusable(): HTMLElement[]
	{
		return [...this.shell.nativeElement.querySelectorAll<HTMLElement>(ModalComponent.FOCUSABLE)]
			.filter(element => element.getClientRects().length > 0);
	}

	private focusFirst(): void
	{
		const shell = this.shell.nativeElement;
		const visible = (element: HTMLElement) => element.getClientRects().length > 0;
		const target = shell.querySelector<HTMLElement>('[autofocus]')
			?? [...shell.querySelectorAll<HTMLElement>(ModalComponent.FIELDS)].find(visible)
			?? this.focusable().find(element => !element.classList.contains('btn-close'))
			?? shell;
		target.focus({preventScroll: true});
	}

	/** Dialogs that already carry their own role keep it; the rest are named by their header. */
	private labelDialog(): void
	{
		const shell = this.shell.nativeElement;
		if (shell.querySelector('[role="dialog"], [role="alertdialog"]')) {
			return;
		}
		shell.setAttribute('role', 'dialog');
		shell.setAttribute('aria-modal', 'true');
		const title = shell.querySelector<HTMLElement>('h1, h2, h3, h4, h5, h6, .card-header .fw-semibold, .card-header');
		if (title) {
			title.id ||= `modal-title-${ModalComponent.nextId++}`;
			shell.setAttribute('aria-labelledby', title.id);
		}
	}

	public onBackdropClick(event: MouseEvent): void
	{
		if (this.closeOnBackdrop && event.target === event.currentTarget) {
			this.dismiss.emit();
		}
	}

	public onContentClick(event: MouseEvent): void
	{
		if (this.isolateClicks) {
			event.stopPropagation();
		}
	}

}
