import {Component, ChangeDetectionStrategy, Input, computed} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {HttpErrorResponse} from '@angular/common/http';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {faDownload, faKey, faRightFromBracket, faTrash} from '@fortawesome/free-solid-svg-icons';
import {ConfirmDialogService} from '@src/Components/Common/ConfirmDialogService';
import {PluralPipe} from '@src/Components/Common/PluralPipe';
import {DeleteAccountDialogComponent} from '@src/Components/Account/DeleteAccountDialogComponent';
import {AccountApiService} from '@src/Model/API/AccountApiService';
import {AccountProfile} from '@src/Model/API/Schema/Account/AccountProfile';
import {AccountPlansExporter} from '@src/Model/Account/AccountPlansExporter';
import {AuthService} from '@src/Model/Auth/AuthService';
import {LogoutService} from '@src/Model/Auth/LogoutService';
import {PlanCountsService} from '@src/Model/Planner/PlanCountsService';
import {NotificationService} from '@src/Model/NotificationService';
import {ApiErrorMessage} from '@src/Model/ApiErrorMessage';

@Component({
	selector: 'account-data-card',
	templateUrl: './AccountDataCardComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [FormsModule, FaIconComponent, PluralPipe, DeleteAccountDialogComponent],
	styles: [`
		.data-row {
			display: flex;
			flex-wrap: wrap;
			align-items: center;
			gap: 0.5rem 1rem;
			padding: 0.75rem 1rem;
		}
		.data-row + .data-row {
			border-top: 1px solid var(--bs-border-color);
		}
		.data-text {
			flex: 1 1 260px;
			min-width: 0;
		}
		.password-form {
			flex-basis: 100%;
			max-width: 420px;
		}
	`],
})
export class AccountDataCardComponent
{

	@Input({required: true}) public profile!: AccountProfile;

	public readonly faDownload = faDownload;
	public readonly faKey = faKey;
	public readonly faRightFromBracket = faRightFromBracket;
	public readonly faTrash = faTrash;

	public readonly planCount = computed(() => [...this.planCounts.counts().values()].reduce((sum, count) => sum + count.planCount, 0));
	public readonly versionCount = computed(() => this.planCounts.counts().size);

	public exporting = false;
	public exportError: string | null = null;

	public passwordOpen = false;
	public currentPassword = '';
	public newPassword = '';
	public changingPassword = false;
	public passwordError: string | null = null;
	public passwordChanged = false;

	public signingOut = false;
	public signOutError: string | null = null;

	public deleteOpen = false;

	public constructor(
		private readonly accountApi: AccountApiService,
		private readonly exporter: AccountPlansExporter,
		private readonly auth: AuthService,
		private readonly logout: LogoutService,
		private readonly confirmDialog: ConfirmDialogService,
		private readonly notifications: NotificationService,
		private readonly planCounts: PlanCountsService,
	)
	{
		this.planCounts.refresh();
	}

	public async downloadAll(): Promise<void>
	{
		if (this.exporting) {
			return;
		}
		this.exporting = true;
		this.exportError = null;
		try {
			const result = await this.exporter.exportAll();
			if (result.files.length === 0) {
				this.notifications.showSuccess('There are no plans in your account yet.');
			} else {
				const what = result.versionCount > 1 ? ` (${result.versionCount} game versions)` : '';
				const where = result.savedPaths.length > 0 ? `Saved to ${result.savedPaths[0]}` : `Downloaded ${result.files[0]}`;
				this.notifications.showSuccess(`${where}${what}.`);
			}
		} catch (error) {
			this.exportError = ApiErrorMessage.of(error, 'Could not download your plans.');
		} finally {
			this.exporting = false;
		}
	}

	public togglePasswordForm(): void
	{
		this.passwordOpen = !this.passwordOpen;
		this.passwordError = null;
		this.passwordChanged = false;
		this.currentPassword = '';
		this.newPassword = '';
	}

	public changePassword(): void
	{
		if (this.changingPassword) {
			return;
		}
		if (this.newPassword.length < 8) {
			this.passwordError = 'The new password needs at least 8 characters.';
			return;
		}
		this.changingPassword = true;
		this.passwordError = null;
		this.accountApi.changePassword(this.currentPassword, this.newPassword).subscribe({
			next: tokens => {
				this.auth.storeSession(this.auth.currentLogin() ?? this.profile.login, tokens);
				this.changingPassword = false;
				this.passwordOpen = false;
				this.passwordChanged = true;
				this.currentPassword = '';
				this.newPassword = '';
			},
			error: (err: HttpErrorResponse) => {
				this.changingPassword = false;
				this.passwordError = ApiErrorMessage.of(err, 'Could not change the password.');
			},
		});
	}

	public async signOutEverywhere(): Promise<void>
	{
		const confirmed = await this.confirmDialog.ask({
			title: 'Sign out everywhere?',
			message: 'You will be signed out on every device and browser, this one too. Your plans stay in your account.',
			confirmLabel: 'Sign out everywhere',
		});
		if (!confirmed) {
			return;
		}
		this.signingOut = true;
		this.signOutError = null;
		this.accountApi.signOutEverywhere().subscribe({
			next: () => {
				this.notifications.showSuccess('You are signed out everywhere.');
				this.logout.signOutHere();
			},
			error: (err: HttpErrorResponse) => {
				this.signingOut = false;
				this.signOutError = ApiErrorMessage.of(err, 'Could not sign out everywhere.');
			},
		});
	}

}
