import {Component, ChangeDetectionStrategy} from '@angular/core';
import {ActivatedRoute, Router, RouterLink} from '@angular/router';
import {FormsModule} from '@angular/forms';
import {HttpErrorResponse} from '@angular/common/http';
import {AuthLayoutComponent} from '@src/Components/Auth/AuthLayoutComponent';
import {OAuthProviderButtonsComponent} from '@src/Components/Auth/OAuthProviderButtonsComponent';
import {AuthApiService} from '@src/Model/API/AuthApiService';
import {AuthReturnUrlService} from '@src/Model/Auth/AuthReturnUrlService';
import {AuthService} from '@src/Model/Auth/AuthService';
import {RegisterResponse} from '@src/Model/API/Schema/Auth/RegisterResponse';
import {NotificationService} from '@src/Model/NotificationService';
import {ApiErrorMessage} from '@src/Model/ApiErrorMessage';

@Component({
	selector: 'auth-register',
	templateUrl: './RegisterComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [FormsModule, RouterLink, AuthLayoutComponent, OAuthProviderButtonsComponent],
})
export class RegisterComponent
{

	public showClassicForm = false;

	public login = '';
	public email = '';
	public password = '';
	public loading = false;
	public error = '';

	public readonly returnUrl: string;

	public constructor(
		private readonly authApiService: AuthApiService,
		private readonly authService: AuthService,
		private readonly notifications: NotificationService,
		private readonly router: Router,
		route: ActivatedRoute,
	)
	{
		this.returnUrl = AuthReturnUrlService.sanitize(route.snapshot.queryParamMap.get('returnUrl'));
	}

	public submit(): void
	{
		this.error = '';
		this.loading = true;
		this.authApiService.register(this.login, this.email, this.password).subscribe({
			next: response => this.signIn(response),
			error: (err: HttpErrorResponse) => {
				this.error = ApiErrorMessage.of(err, 'Registration failed. Please try again.');
				this.loading = false;
			},
		});
	}

	private signIn(response: RegisterResponse): void
	{
		const login = this.login.trim();
		const {accessToken, refreshToken, expiresIn} = response;
		if (accessToken === undefined || refreshToken === undefined || expiresIn === undefined) {
			void this.router.navigate(['/auth/login'], {queryParams: {method: 'password', login, returnUrl: this.returnUrl}});
			return;
		}
		this.authService.storeSession(login, {tokenType: 'Bearer', accessToken, refreshToken, expiresIn});
		this.notifications.showSuccess('Account created. You are signed in.');
		void this.router.navigateByUrl(this.returnUrl);
	}

}
