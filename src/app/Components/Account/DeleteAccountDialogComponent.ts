import {Component, ChangeDetectionStrategy, EventEmitter, Input, Output} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {RouterLink} from '@angular/router';
import {HttpErrorResponse} from '@angular/common/http';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {faTriangleExclamation} from '@fortawesome/free-solid-svg-icons';
import {ModalComponent} from '@src/Components/Common/ModalComponent';
import {FocusOnInitDirective} from '@src/Components/Common/FocusOnInitDirective';
import {PluralPipe} from '@src/Components/Common/PluralPipe';
import {InfoNoteComponent} from '@src/Components/Common/InfoNoteComponent';
import {AccountApiService} from '@src/Model/API/AccountApiService';
import {AccountProfile} from '@src/Model/API/Schema/Account/AccountProfile';
import {LogoutService} from '@src/Model/Auth/LogoutService';
import {NotificationService} from '@src/Model/NotificationService';
import {ApiErrorMessage} from '@src/Model/ApiErrorMessage';

@Component({
	selector: 'delete-account-dialog',
	templateUrl: './DeleteAccountDialogComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [FormsModule, RouterLink, FaIconComponent, ModalComponent, FocusOnInitDirective, PluralPipe, InfoNoteComponent],
	styles: `
		.delete-card { width: min(500px, calc(100vw - 2rem)); }
		@media (max-width: 575.98px) {
			.delete-card { width: 100%; }
		}
	`,
})
export class DeleteAccountDialogComponent
{

	@Input({required: true}) public profile!: AccountProfile;
	@Input({required: true}) public planCount = 0;
	@Input({required: true}) public versionCount = 0;
	@Output() public readonly closed = new EventEmitter<void>();
	@Output() public readonly downloadPlans = new EventEmitter<void>();

	public readonly faTriangleExclamation = faTriangleExclamation;

	public typedLogin = '';
	public deleting = false;
	public error: string | null = null;
	public modCount = 0;

	public constructor(
		private readonly accountApi: AccountApiService,
		private readonly logout: LogoutService,
		private readonly notifications: NotificationService,
	)
	{
	}

	public get confirmed(): boolean
	{
		return this.typedLogin.trim() === this.profile.login;
	}

	public close(): void
	{
		if (!this.deleting) {
			this.closed.emit();
		}
	}

	public deleteAccount(): void
	{
		if (!this.confirmed || this.deleting) {
			return;
		}
		this.deleting = true;
		this.error = null;
		this.modCount = 0;
		this.accountApi.deleteAccount(this.profile.login).subscribe({
			next: () => {
				this.notifications.showSuccess('Your account was deleted.');
				this.logout.signOutHere();
			},
			error: (err: HttpErrorResponse) => {
				this.deleting = false;
				const mods = (err.error as {mods?: unknown} | null)?.mods;
				if (err.status === 409 && typeof mods === 'number') {
					this.modCount = mods;
					return;
				}
				this.error = ApiErrorMessage.of(err, 'Could not delete your account.');
			},
		});
	}

}
