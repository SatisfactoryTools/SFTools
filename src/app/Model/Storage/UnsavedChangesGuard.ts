import {Injectable} from '@angular/core';
import {PlanManager} from '@src/Model/Planner/PlanManager';
import {AppStorage} from '@src/Model/Storage/AppStorage';

/** The browser's own "Leave site?" question, only while closing or reloading would lose something. */
@Injectable({providedIn: 'root'})
export class UnsavedChangesGuard
{

	private started = false;

	public constructor(
		private readonly storage: AppStorage,
		private readonly planManager: PlanManager,
	)
	{
	}

	public start(): void
	{
		if (this.started) {
			return;
		}
		this.started = true;
		window.addEventListener('beforeunload', event => {
			if (this.wouldLoseChanges()) {
				event.preventDefault();
			}
		});
	}

	/** Unsaved plan edits survive a reload while the browser can store them; only when it cannot are they really at risk. */
	public wouldLoseChanges(): boolean
	{
		return this.storage.hasUnsavedValues() || (this.planManager.hasUnsavedChanges() && this.storage.problem() !== null);
	}

}
