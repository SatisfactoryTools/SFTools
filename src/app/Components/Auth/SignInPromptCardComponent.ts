import {Component, ChangeDetectionStrategy} from '@angular/core';
import {Router, RouterLink} from '@angular/router';
import {OAuthProviderButtonsComponent} from '@src/Components/Auth/OAuthProviderButtonsComponent';
import {SignInPromptService} from '@src/Model/Auth/SignInPromptService';
import {AppPlatform} from '@src/Model/Desktop/AppPlatform';

/** Sits in a canvas corner rather than a modal, so it never stands between the user and the plan they just made. */
@Component({
	selector: 'sign-in-prompt-card',
	templateUrl: './SignInPromptCardComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [RouterLink, OAuthProviderButtonsComponent],
	styles: [`
		:host {
			display: block;
		}
		.prompt-card {
			position: relative;
			width: min(340px, calc(100vw - 24px));
			box-shadow: 0 0.75rem 2rem rgba(0, 0, 0, 0.5);
		}
		.prompt-close {
			position: absolute;
			top: 0.6rem;
			right: 0.6rem;
		}
	`],
})
export class SignInPromptCardComponent
{

	public constructor(
		protected readonly signInPrompt: SignInPromptService,
		protected readonly platform: AppPlatform,
		private readonly router: Router,
	)
	{
	}

	public get returnUrl(): string
	{
		return this.router.url;
	}

}
