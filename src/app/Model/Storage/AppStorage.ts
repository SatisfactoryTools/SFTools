import {Signal, WritableSignal, signal} from '@angular/core';
import {Observable, Subject} from 'rxjs';
import {StorageProblem} from '@src/Model/Storage/StorageProblem';

/** Synchronous like localStorage because services read it in their constructors; the desktop files are read into memory before the app starts. */
export abstract class AppStorage
{

	private readonly problemSignal: WritableSignal<StorageProblem | null> = signal(null);
	public readonly problem: Signal<StorageProblem | null> = this.problemSignal.asReadonly();

	/** Keys another tab wrote. */
	private readonly externalChangesSubject = new Subject<string>();
	public readonly externalChanges: Observable<string> = this.externalChangesSubject.asObservable();

	public abstract getItem(key: string): string | null;

	public abstract setItem(key: string, value: string): void;

	public abstract removeItem(key: string): void;

	public abstract keys(prefix: string): string[];

	/** True while some values live only in memory and would be gone after a reload. */
	public hasUnsavedValues(): boolean
	{
		return false;
	}

	public getJson(key: string): unknown | null
	{
		const raw = this.getItem(key);
		if (raw === null) {
			return null;
		}
		try {
			return JSON.parse(raw);
		} catch {
			return null;
		}
	}

	public setJson(key: string, value: unknown): void
	{
		this.setItem(key, JSON.stringify(value));
	}

	protected reportProblem(problem: StorageProblem): void
	{
		if (this.problemSignal() !== 'blocked') {
			this.problemSignal.set(problem);
		}
	}

	protected reportExternalChange(key: string): void
	{
		this.externalChangesSubject.next(key);
	}

}
