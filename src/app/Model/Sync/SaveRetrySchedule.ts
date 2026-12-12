import {Signal, WritableSignal, signal} from '@angular/core';

/** Backs off after each failed save, and tries again at once when the connection returns or the tab is looked at again. */
export class SaveRetrySchedule
{

	private static readonly DELAYS = [5_000, 15_000, 30_000, 60_000];

	private attempts = 0;
	private timer: ReturnType<typeof setTimeout> | null = null;

	private readonly nextAttemptSignal: WritableSignal<number | null> = signal(null);
	public readonly nextAttempt: Signal<number | null> = this.nextAttemptSignal.asReadonly();

	public constructor(private readonly retry: () => void)
	{
		window.addEventListener('online', () => this.now());
		document.addEventListener('visibilitychange', () => {
			if (document.visibilityState === 'visible') {
				this.now();
			}
		});
	}

	public schedule(): void
	{
		this.clear();
		const delay = SaveRetrySchedule.DELAYS[Math.min(this.attempts, SaveRetrySchedule.DELAYS.length - 1)];
		this.attempts++;
		this.nextAttemptSignal.set(Date.now() + delay);
		this.timer = setTimeout(() => this.fire(), delay);
	}

	/** Only when a retry is waiting: nothing to do otherwise. */
	public now(): void
	{
		if (this.timer !== null) {
			this.fire();
		}
	}

	public reset(): void
	{
		this.attempts = 0;
		this.clear();
	}

	private fire(): void
	{
		this.clear();
		this.retry();
	}

	private clear(): void
	{
		if (this.timer !== null) {
			clearTimeout(this.timer);
			this.timer = null;
		}
		this.nextAttemptSignal.set(null);
	}

}
