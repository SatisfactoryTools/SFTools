import {Injectable, Signal, computed, effect, signal} from '@angular/core';
import {AuthService} from '@src/Model/Auth/AuthService';
import {NotificationService} from '@src/Model/NotificationService';
import {SettingsManager} from '@src/Model/Settings/SettingsManager';
import {AppStorage} from '@src/Model/Storage/AppStorage';
import {SessionAppStorage} from '@src/Model/Storage/SessionAppStorage';
import {ConnectivityService} from '@src/Model/Network/ConnectivityService';

@Injectable({providedIn: 'root'})
export class SignInPromptService
{

	private static readonly SESSION_KEY = 'sftools.signInPrompt.shown';
	private static readonly SNOOZE_KEY = 'sftools.signInPrompt.snoozedUntil';
	private static readonly SNOOZE_MS = 24 * 60 * 60 * 1000;

	private readonly visibleSignal = signal(false);
	public readonly visible: Signal<boolean> = this.visibleSignal.asReadonly();

	public readonly enabled: Signal<boolean> = computed(
		() => !this.auth.isAuthenticated() && this.settings.account().signInPrompts && this.connectivity.online(),
	);

	public constructor(
		private readonly auth: AuthService,
		private readonly settings: SettingsManager,
		private readonly notifications: NotificationService,
		private readonly storage: AppStorage,
		private readonly session: SessionAppStorage,
		private readonly connectivity: ConnectivityService,
	)
	{
		effect(() => {
			if (!this.enabled()) {
				this.visibleSignal.set(false);
			}
		});
	}

	public maybePrompt(): void
	{
		if (!this.enabled() || this.shownThisSession()) {
			return;
		}
		const snoozedUntil = Number(this.storage.getItem(SignInPromptService.SNOOZE_KEY) ?? 0);
		if (Number.isFinite(snoozedUntil) && snoozedUntil > Date.now()) {
			return;
		}
		this.markShown();
		this.visibleSignal.set(true);
	}

	public continueWithout(): void
	{
		this.storage.setItem(SignInPromptService.SNOOZE_KEY, String(Date.now() + SignInPromptService.SNOOZE_MS));
		this.visibleSignal.set(false);
	}

	public hide(): void
	{
		this.visibleSignal.set(false);
	}

	public disable(): void
	{
		this.settings.updateAccount({signInPrompts: false});
		this.visibleSignal.set(false);
		this.notifications.showSuccess('Sign-in reminders are off. You can turn them back on in Settings → Account.');
	}

	private shownThisSession(): boolean
	{
		return this.session.getItem(SignInPromptService.SESSION_KEY) !== null;
	}

	private markShown(): void
	{
		this.session.setItem(SignInPromptService.SESSION_KEY, '1');
	}

}
