import {Injectable, Signal, signal} from '@angular/core';
import {toObservable} from '@angular/core/rxjs-interop';
import {skip} from 'rxjs/operators';
import {AuthService} from '@src/Model/Auth/AuthService';
import {PlannerLocation} from '@src/Model/Planner/PlannerLocation';
import {AppStorage} from '@src/Model/Storage/AppStorage';

@Injectable({providedIn: 'root'})
export class PlannerLocationService
{

	private static readonly STORAGE_KEY = 'sftools.lastPlanner';

	private readonly locationSignal = signal<PlannerLocation | null>(null);
	public readonly location: Signal<PlannerLocation | null> = this.locationSignal.asReadonly();

	public constructor(
		authService: AuthService,
		private readonly storage: AppStorage,
	)
	{
		this.locationSignal.set(this.load());

		// On sign-out the plan is the account's (the link would reopen it read-only); the version is public and stays.
		toObservable(authService.isAuthenticated).pipe(skip(1)).subscribe(isAuthenticated => {
			if (!isAuthenticated) {
				this.forgetPlan();
			}
		});
	}

	public forgetPlan(): void
	{
		const location = this.locationSignal();
		if (location === null || location.planId === null) {
			return;
		}
		this.remember(location.versionSlug, null);
	}

	public remember(versionSlug: string, planId: string | null): void
	{
		const location: PlannerLocation = {versionSlug, planId};
		this.locationSignal.set(location);
		this.storage.setJson(PlannerLocationService.STORAGE_KEY, location);
	}

	private load(): PlannerLocation | null
	{
		const parsed = this.storage.getJson(PlannerLocationService.STORAGE_KEY) as PlannerLocation | null;
		if (typeof parsed?.versionSlug !== 'string') {
			return null;
		}
		return {versionSlug: parsed.versionSlug, planId: typeof parsed.planId === 'string' ? parsed.planId : null};
	}

}
