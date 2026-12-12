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
	private static readonly SESSION_START_KEY = 'sftools.signInPrompt.sessionStart';
	private static readonly SESSIONS_KEY = 'sftools.signInPrompt.sessions';
	private static readonly SNOOZE_KEY = 'sftools.signInPrompt.snoozedUntil';
	private static readonly SNOOZE_MS = 24 * 60 * 60 * 1000;
	private static readonly FIRST_SESSION_DELAY_MS = 5 * 60 * 1000;
	private static readonly FIRST_SESSION_RESULTS = 3;
	private static readonly BAR_HEIGHT_GUESS = 36;

	private readonly sessionNumber: number;
	private readonly sessionStart: number;
	private resultsThisSession = 0;

	private readonly visibleSignal = signal(false);
	public readonly visible: Signal<boolean> = this.visibleSignal.asReadonly();

	private readonly barHeightSignal = signal(0);
	/** Height of the planner's sign-in bar; the canvas fits the graph above it. */
	public readonly barHeight: Signal<number> = computed(() => this.visibleSignal() ? (this.barHeightSignal() || SignInPromptService.BAR_HEIGHT_GUESS) : 0);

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
		const start = Number(this.session.getItem(SignInPromptService.SESSION_START_KEY) ?? NaN);
		const previous = Number(this.storage.getItem(SignInPromptService.SESSIONS_KEY) ?? 0);
		if (Number.isFinite(start)) {
			this.sessionStart = start;
			this.sessionNumber = Number.isFinite(previous) ? Math.max(1, previous) : 1;
		} else {
			this.sessionStart = Date.now();
			this.sessionNumber = (Number.isFinite(previous) ? previous : 0) + 1;
			this.session.setItem(SignInPromptService.SESSION_START_KEY, String(this.sessionStart));
			this.storage.setItem(SignInPromptService.SESSIONS_KEY, String(this.sessionNumber));
		}
		effect(() => {
			if (!this.enabled()) {
				this.visibleSignal.set(false);
			}
		});
	}

	/** Called after each calculation with a result. The first visit is left alone unless the user has stayed a while and kept editing. */
	public maybePrompt(): void
	{
		this.resultsThisSession++;
		this.promptIfDue();
	}

	private promptIfDue(): void
	{
		if (!this.enabled() || this.shownThisSession()) {
			return;
		}
		const settledIn = this.sessionNumber >= 2 || (
			Date.now() - this.sessionStart >= SignInPromptService.FIRST_SESSION_DELAY_MS
			&& this.resultsThisSession >= SignInPromptService.FIRST_SESSION_RESULTS
		);
		if (!settledIn) {
			return;
		}
		const snoozedUntil = Number(this.storage.getItem(SignInPromptService.SNOOZE_KEY) ?? 0);
		if (Number.isFinite(snoozedUntil) && snoozedUntil > Date.now()) {
			return;
		}
		this.markShown();
		this.visibleSignal.set(true);
	}

	/** Opening a plan that already has a result is not an edit, so it only counts from the second session on. */
	public maybePromptForSavedPlan(): void
	{
		if (this.sessionNumber >= 2) {
			this.promptIfDue();
		}
	}

	public setBarHeight(height: number): void
	{
		this.barHeightSignal.set(Math.max(0, Math.round(height)));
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
