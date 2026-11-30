import {Component, ChangeDetectionStrategy} from '@angular/core';
import {Location} from '@angular/common';
import {Router, RouterLink, ActivatedRoute} from '@angular/router';
import {FormsModule} from '@angular/forms';
import {HttpErrorResponse} from '@angular/common/http';
import {AuthLayoutComponent} from '@src/Components/Auth/AuthLayoutComponent';
import {AuthApiService} from '@src/Model/API/AuthApiService';
import {ApiErrorMessage} from '@src/Model/ApiErrorMessage';

@Component({
	selector: 'auth-reset-password',
	templateUrl: './ResetPasswordComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [FormsModule, RouterLink, AuthLayoutComponent],
})
export class ResetPasswordComponent
{

	public password = '';
	public loading = false;
	public error = '';
	public success = false;

	private readonly token: string;

	public constructor(
		private readonly authApiService: AuthApiService,
		private readonly router: Router,
		route: ActivatedRoute,
		location: Location,
	)
	{
		this.token = route.snapshot.queryParamMap.get('token') ?? '';
		// Out of the address bar (and so out of history, screenshots and copied links) once it is read.
		if (this.token !== '') {
			location.replaceState(location.path().split('?')[0]);
		}
	}

	public submit(): void
	{
		if (!this.token) {
			this.error = 'Reset token is missing. Please use the link from your email.';
			return;
		}
		this.error = '';
		this.loading = true;
		this.authApiService.resetPassword(this.token, this.password).subscribe({
			next: () => {
				this.success = true;
				this.loading = false;
			},
			error: (err: HttpErrorResponse) => {
				this.error = ApiErrorMessage.of(err, 'Password reset failed. Please try again.');
				this.loading = false;
			},
		});
	}

}
