import {Component, ChangeDetectionStrategy, ElementRef, OnDestroy, signal, untracked} from '@angular/core';
import {Router, RouterLink} from '@angular/router';
import {OAuthProviderButtonsComponent} from '@src/Components/Auth/OAuthProviderButtonsComponent';
import {SignInPromptService} from '@src/Model/Auth/SignInPromptService';
import {AppStorage} from '@src/Model/Storage/AppStorage';
import {AppPlatform} from '@src/Model/Desktop/AppPlatform';

/** A slim bar above the status bar, so it never covers the plan the user just made. */
@Component({
	selector: 'sign-in-bar',
	templateUrl: './SignInBarComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [RouterLink, OAuthProviderButtonsComponent],
	styles: [`
		:host {
			display: block;
		}
		.sign-in-bar {
			display: flex;
			flex-wrap: wrap;
			align-items: center;
			gap: 0.25rem 0.75rem;
			padding: 0.3rem 0.75rem;
			background: #1b2834;
			border-top: 1px solid #34475a;
			color: #c5d0db;
			font-size: 0.875rem;
		}
		.bar-text {
			flex: 1 1 16rem;
			min-width: 0;
		}
		.bar-actions {
			display: flex;
			align-items: center;
			gap: 0.5rem;
			margin-left: auto;
		}
		.bar-providers {
			flex-basis: 100%;
			display: flex;
			flex-wrap: wrap;
			align-items: center;
			gap: 0.5rem 1rem;
			padding: 0.25rem 0 0.2rem;
		}
	`],
})
export class SignInBarComponent implements OnDestroy
{

	private readonly expandedSignal = signal(false);
	public readonly expanded = this.expandedSignal.asReadonly();

	private readonly resizeObserver: ResizeObserver | null = null;

	public constructor(
		protected readonly signInPrompt: SignInPromptService,
		protected readonly platform: AppPlatform,
		protected readonly storage: AppStorage,
		private readonly router: Router,
		elementRef: ElementRef<HTMLElement>,
	)
	{
		if (typeof ResizeObserver !== 'undefined') {
			// Firefox has fired observers while a computed was mid-evaluation, where the signal write throws NG0600.
			this.resizeObserver = new ResizeObserver(() => untracked(() => signInPrompt.setBarHeight(elementRef.nativeElement.offsetHeight)));
			this.resizeObserver.observe(elementRef.nativeElement);
		}
	}

	public get returnUrl(): string
	{
		return this.router.url;
	}

	public toggle(): void
	{
		this.expandedSignal.update(expanded => !expanded);
	}

	public ngOnDestroy(): void
	{
		this.resizeObserver?.disconnect();
		this.signInPrompt.setBarHeight(0);
	}

}
