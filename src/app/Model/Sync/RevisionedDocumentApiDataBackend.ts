import {Observable, of, Subject, throwError} from 'rxjs';
import {catchError, concatMap, debounceTime, map, tap} from 'rxjs/operators';
import {HttpErrorResponse} from '@angular/common/http';
import {RevisionedDocumentApi} from '@src/Model/API/RevisionedDocumentApi';
import {NotificationService} from '@src/Model/NotificationService';
import {DataBackend} from '@src/Model/Sync/DataBackend';
import {SyncReporter} from '@src/Model/Sync/SyncReporter';
import {SyncedStore} from '@src/Model/Sync/SyncedStore';

export class RevisionedDocumentApiDataBackend<T> implements DataBackend<T>, SyncReporter<T>
{

	private revision = 0;
	private readonly saveSubject = new Subject<T>();

	private readonly syncedSubject = new Subject<SyncedStore<T>>();
	public readonly synced: Observable<SyncedStore<T>> = this.syncedSubject.asObservable();

	public constructor(
		private readonly api: RevisionedDocumentApi,
		private readonly notifications: NotificationService,
		/** In the desktop app an offline mirror keeps unsaved edits, so a lost connection is not worth a warning. */
		private readonly connectionLossExpected: boolean,
		private readonly logLabel: string,
		private readonly failureMessage: string,
	)
	{
		this.saveSubject.pipe(
			debounceTime(1000),
			concatMap(data => this.put(data).pipe(
				catchError(err => {
					console.error(`${this.logLabel} API sync failed:`, err);
					if (this.connectionLossExpected && err instanceof HttpErrorResponse && err.status === 0) {
						return of(void 0);
					}
					this.notifications.show(this.failureMessage, 10_000);
					return of(void 0);
				}),
			)),
		).subscribe();
	}

	public load(): Observable<T | null>
	{
		return this.api.get().pipe(
			map(response => {
				this.revision = response.revision;
				// revision 0 (or an empty payload) means "use client defaults".
				if (response.revision === 0 || !response.data || response.data === '{}') {
					return null;
				}
				try {
					return JSON.parse(response.data) as T;
				} catch {
					return null;
				}
			}),
		);
	}

	public save(data: T): Observable<void>
	{
		this.saveSubject.next(data);
		return of(void 0);
	}

	public clear(): Observable<void>
	{
		return of(void 0);
	}

	private put(data: T): Observable<void>
	{
		return this.api.save(JSON.stringify(data), this.revision).pipe(
			tap(response => {
				this.revision = response.revision;
				this.syncedSubject.next({scope: '', data});
			}),
			map(() => void 0),
			catchError(err => {
				// Another session saved first: adopt its revision and retry so the local edit wins (the account holds only one document).
				if (err instanceof HttpErrorResponse && err.status === 409 && typeof err.error?.currentRevision === 'number') {
					this.revision = err.error.currentRevision;
					return this.put(data);
				}
				return throwError(() => err);
			}),
		);
	}

}
