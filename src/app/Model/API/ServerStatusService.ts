import {Injectable, Signal, WritableSignal, computed, signal} from '@angular/core';

@Injectable({providedIn: 'root'})
export class ServerStatusService
{

	private readonly pendingRetriesSignal: WritableSignal<number> = signal(0);

	private readonly officialAppOnlySignal: WritableSignal<boolean> = signal(false);

	public readonly retrying: Signal<boolean> = computed(() => this.pendingRetriesSignal() > 0);

	public readonly officialAppOnly: Signal<boolean> = this.officialAppOnlySignal.asReadonly();

	/** Some data on the page comes from the copy kept on this device because the server did not answer. */
	private readonly savedCopySignal: WritableSignal<boolean> = signal(false);
	public readonly usingSavedCopy: Signal<boolean> = this.savedCopySignal.asReadonly();

	public retryStarted(): void
	{
		this.pendingRetriesSignal.update(pending => pending + 1);
	}

	public retryFinished(): void
	{
		this.pendingRetriesSignal.update(pending => Math.max(0, pending - 1));
	}

	public reportSavedCopy(): void
	{
		this.savedCopySignal.set(true);
	}

	public clearSavedCopy(): void
	{
		this.savedCopySignal.set(false);
	}

	public reportOfficialAppOnly(): void
	{
		this.officialAppOnlySignal.set(true);
	}

}
