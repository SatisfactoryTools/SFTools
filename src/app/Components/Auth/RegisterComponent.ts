import {Component, ChangeDetectionStrategy} from '@angular/core';
import {ActivatedRoute, RouterLink} from '@angular/router';
import {FormsModule} from '@angular/forms';
import {HttpErrorResponse} from '@angular/common/http';
import {AuthLayoutComponent} from '@src/Components/Auth/AuthLayoutComponent';
import {OAuthProviderButtonsComponent} from '@src/Components/Auth/OAuthProviderButtonsComponent';
import {AuthApiService} from '@src/Model/API/AuthApiService';
import {AuthReturnUrlService} from '@src/Model/Auth/AuthReturnUrlService';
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
	public success = false;

	public readonly returnUrl: string;

	public constructor(private readonly authApiService: AuthApiService, route: ActivatedRoute)
	{
		this.returnUrl = AuthReturnUrlService.sanitize(route.snapshot.queryParamMap.get('returnUrl'));
	}

	public submit(): void
	{
		this.error = '';
		this.loading = true;
		this.authApiService.register(this.login, this.email, this.password).subscribe({
			next: () => {
				this.success = true;
				this.loading = false;
			},
			error: (err: HttpErrorResponse) => {
				this.error = ApiErrorMessage.of(err, 'Registration failed. Please try again.');
				this.loading = false;
			},
		});
	}

}
