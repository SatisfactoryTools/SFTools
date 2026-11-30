import {Component, ChangeDetectionStrategy, EventEmitter, HostListener, Input, Output} from '@angular/core';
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
export class ModalComponent
{

	@Input() public zIndex = 1070;
	@Input() public padded = false;
	@Input() public sheetOnPhone = false;
	@Input() public closeOnBackdrop = true;
	@Input() public closeOnEscape = true;
	/** Off for dialogs holding body-attached dropdowns: those close on a document click, which must reach the document. */
	@Input() public isolateClicks = true;

	@Output() public readonly dismiss = new EventEmitter<void>();

	@HostListener('document:keydown.escape')
	public onEscape(): void
	{
		if (this.closeOnEscape) {
			this.dismiss.emit();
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
