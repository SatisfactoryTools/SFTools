import {Injectable, Signal, signal} from '@angular/core';
import {Observable, Subject} from 'rxjs';

/** Lets the zoom bar open the find box, which lives in the planner, and show whether it is open. */
@Injectable()
export class FindNodeState
{

	private readonly openSignal = signal(false);
	public readonly open: Signal<boolean> = this.openSignal.asReadonly();

	private readonly toggleSubject = new Subject<void>();
	public readonly toggleRequests: Observable<void> = this.toggleSubject.asObservable();

	public requestToggle(): void
	{
		this.toggleSubject.next();
	}

	public setOpen(open: boolean): void
	{
		this.openSignal.set(open);
	}

}
