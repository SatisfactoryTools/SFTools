import {Injectable, OnDestroy, Signal, WritableSignal, computed, signal} from '@angular/core';
import {toObservable} from '@angular/core/rxjs-interop';
import {Observable, Subscription, forkJoin, of, switchMap} from 'rxjs';
import {catchError, filter, finalize, map, skip} from 'rxjs/operators';
import {AuthService} from '@src/Model/Auth/AuthService';
import {NotificationService} from '@src/Model/NotificationService';
import {DataBackend} from '@src/Model/Sync/DataBackend';
import {ConflictResolver} from '@src/Model/Sync/ConflictResolver';
import {LoadResult} from '@src/Model/Sync/LoadResult';

@Injectable()
export abstract class SyncableService<T> implements OnDestroy
{

	private readonly dataSignal: WritableSignal<T>;
	public readonly data: Signal<T>;

	private readonly loadedSignal: WritableSignal<boolean> = signal(false);
	public readonly loaded: Signal<boolean> = this.loadedSignal.asReadonly();

	/** A count, not a flag: a reload can start while the previous load is still on its way. */
	private readonly pendingLoadsSignal: WritableSignal<number> = signal(0);
	public readonly loading: Signal<boolean> = computed(() => this.pendingLoadsSignal() > 0);

	/** Blocks remote writes until a load succeeds: what is held after a failed load is the default, and saving it would replace what the server still has. */
	private readonly loadFailedSignal: WritableSignal<boolean> = signal(false);
	public readonly loadFailed: Signal<boolean> = this.loadFailedSignal.asReadonly();

	/** The warning is shown once per failed load, not on every edit that follows it. */
	private unsavedWarned = false;

	private activeBackend: DataBackend<T>;
	private readonly subscription = new Subscription();

	protected constructor(
		protected readonly authService: AuthService,
		protected readonly localBackend: DataBackend<T>,
		protected readonly remoteBackend: DataBackend<T> | null,
		private readonly conflictResolver: ConflictResolver<T>,
		private readonly emptyValue: T,
		private readonly notifications: NotificationService,
		private readonly label: string,
		/** Off for stores that keep this device's data apart from the account's instead of merging it in. */
		mergeLocalWhenSignedIn = true,
	)
	{
		this.dataSignal = signal(emptyValue);
		this.data = this.dataSignal.asReadonly();

		if (authService.isAuthenticated() && remoteBackend !== null) {
			this.activeBackend = remoteBackend;
			// Data stored while signed out on a page that never built this service (the sign-in happened elsewhere) is merged now, as onLogin would have.
			if (mergeLocalWhenSignedIn) {
				this.loadSignedIn(remoteBackend);
			} else {
				this.loadFrom(remoteBackend);
			}
		} else {
			this.activeBackend = localBackend;
			this.loadFrom(localBackend);
		}

		this.subscription.add(
			toObservable(authService.isAuthenticated).pipe(skip(1)).subscribe(isAuthenticated => {
				if (isAuthenticated) {
					this.onLogin();
				} else {
					this.onLogout();
				}
			}),
		);
	}

	protected persist(data: T): void
	{
		this.dataSignal.set(data);
		// The edit stays in place for this session; only the write to the account waits, because its baseline was never loaded.
		if (this.loadFailedSignal() && this.activeBackend === this.remoteBackend) {
			this.warnUnsaved();
			return;
		}
		this.activeBackend.save(data).subscribe();
	}

	protected reload(): void
	{
		this.loadFrom(this.activeBackend);
	}

	/** Back online: the reload is what sends the edits made offline. Call from a subclass constructor (needs an injection context). */
	protected reloadWhenBackOnline(online: Signal<boolean>): void
	{
		this.subscription.add(
			toObservable(online).pipe(skip(1), filter(isOnline => isOnline)).subscribe(() => {
				if (this.authService.isAuthenticated()) {
					this.reload();
				}
			}),
		);
	}

	protected setActiveBackend(backend: DataBackend<T>): void
	{
		this.activeBackend = backend;
	}

	protected setData(data: T): void
	{
		this.dataSignal.set(data);
	}

	public ngOnDestroy(): void
	{
		this.subscription.unsubscribe();
	}

	protected loadFrom(backend: DataBackend<T>): void
	{
		this.pendingLoadsSignal.update(count => count + 1);
		backend.load().pipe(finalize(() => this.pendingLoadsSignal.update(count => count - 1))).subscribe({
			// A null load means the backend holds nothing, so what is on hand is replaced too:
			// keeping it would show the previous scope's or session's data.
			next: data => {
				this.dataSignal.set(data ?? this.emptyValue);
				this.settleLoad(false);
			},
			// A failed load still counts as settled: a resolver left pending forever would leave the page blank.
			error: () => this.settleLoad(true),
		});
	}

	private settleLoad(failed: boolean): void
	{
		this.loadFailedSignal.set(failed);
		if (!failed) {
			this.unsavedWarned = false;
		}
		this.loadedSignal.set(true);
		this.onLoaded();
	}

	/** Beware: the initial call can happen inside this base constructor, before a subclass's own fields exist. */
	protected onLoaded(): void
	{
	}

	private warnUnsaved(): void
	{
		if (this.unsavedWarned) return;
		this.unsavedWarned = true;
		this.notifications.show(
			`Could not load your ${this.label} from the server. Changes are not saved. Reload the page in a moment.`,
			10_000,
		);
	}

	private loadOutcome(backend: DataBackend<T>): Observable<LoadResult<T>>
	{
		return backend.load().pipe(
			map((data): LoadResult<T> => ({ok: true, data})),
			catchError(() => of<LoadResult<T>>({ok: false, data: null})),
		);
	}

	protected onLogin(): void
	{
		if (this.remoteBackend === null) return;

		const remote = this.remoteBackend;

		forkJoin({
			local: this.loadLocal(),
			remote: this.loadOutcome(remote),
		}).pipe(
			switchMap(({local, remote: remoteResult}): Observable<{resolved: T | null; merged: boolean}> => {
				// An unreachable server is not an empty account: merging would push this device's copy over whatever the account holds.
				if (!remoteResult.ok) return of({resolved: null, merged: false});

				const remoteData = remoteResult.data;
				if (local === null) return of({resolved: remoteData ?? this.emptyValue, merged: false});
				if (remoteData === null) return of({resolved: local, merged: true});
				return this.conflictResolver.resolve({local, remote: remoteData}).pipe(map(resolved => ({resolved, merged: true})));
			}),
		).subscribe(({resolved, merged}) => {
			this.activeBackend = remote;
			if (resolved === null) {
				this.loadFailedSignal.set(true);
				this.warnUnsaved();
				return;
			}
			this.dataSignal.set(resolved);
			this.loadFailedSignal.set(false);
			this.unsavedWarned = false;
			if (merged) {
				this.adoptMerged(remote, resolved);
			}
		});
	}

	/** Unlike onLogin, the account's copy is shown at once: a question about the merge must not hold up the page that asks it. */
	private loadSignedIn(remote: DataBackend<T>): void
	{
		this.pendingLoadsSignal.update(count => count + 1);
		forkJoin({
			local: this.loadLocal(),
			remote: this.loadOutcome(remote),
		}).pipe(finalize(() => this.pendingLoadsSignal.update(count => count - 1))).subscribe(({local, remote: remoteResult}) => {
			if (!remoteResult.ok) {
				this.settleLoad(true);
				return;
			}
			const remoteData = remoteResult.data;
			this.dataSignal.set(remoteData ?? this.emptyValue);
			this.settleLoad(false);
			if (local === null) {
				return;
			}
			if (remoteData === null) {
				this.dataSignal.set(local);
				this.adoptMerged(remote, local);
				return;
			}
			this.conflictResolver.resolve({local, remote: remoteData}).subscribe(resolved => {
				this.dataSignal.set(resolved);
				this.adoptMerged(remote, resolved);
			});
		});
	}

	/** Nothing stored and a store equal to the empty value both mean there is nothing to merge. */
	private loadLocal(): Observable<T | null>
	{
		return this.localBackend.load().pipe(
			map(local => local === null || JSON.stringify(local) === JSON.stringify(this.emptyValue) ? null : local),
			catchError(() => of(null)),
		);
	}

	private adoptMerged(remote: DataBackend<T>, merged: T): void
	{
		remote.save(merged).subscribe();
		this.localBackend.clear().subscribe();
	}

	/** Deliberately writes nothing of the account's data to the device: that would leave it on a shared computer. */
	protected onLogout(): void
	{
		this.activeBackend = this.localBackend;
		this.unsavedWarned = false;
		this.loadFailedSignal.set(false);
		this.dataSignal.set(this.emptyValue);
		this.loadFrom(this.localBackend);
	}

}
