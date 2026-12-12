import {Injectable, Signal, computed, effect, signal, untracked} from '@angular/core';
import {AuthService} from '@src/Model/Auth/AuthService';
import {VersionManager} from '@src/Model/Data/VersionManager';
import {LocalPlanStoreBackend} from '@src/Model/Planner/LocalPlanStoreBackend';
import {PlanCountsService} from '@src/Model/Planner/PlanCountsService';
import {PlanManager} from '@src/Model/Planner/PlanManager';
import {PlannerLocationService} from '@src/Model/Planner/PlannerLocationService';
import {VersionPlanTotal} from '@src/Model/Planner/VersionPlanTotal';
import {AppStorage} from '@src/Model/Storage/AppStorage';

/** Top-level plans per game version: the account's (from the API) plus the ones kept in this browser. The open version is counted live. */
@Injectable({providedIn: 'root'})
export class VersionPlanCounter
{

	private static readonly REFRESH_GAP_MS = 60 * 1000;

	private readonly localStore: LocalPlanStoreBackend;
	private readonly localCountsSignal = signal<ReadonlyMap<string, number>>(new Map());
	private lastRefresh = 0;

	public readonly activeCount: Signal<number> = computed(() =>
		this.planManager.plans().filter(plan => plan.parentPlanId === null).length
		+ this.planManager.localPlans().filter(plan => plan.parentPlanId === null).length,
	);

	public readonly totals: Signal<VersionPlanTotal[]> = computed(() => {
		const activeId = this.versionManager.activeVersion()?.id ?? null;
		const local = this.localCountsSignal();
		const account = this.planCounts.counts();
		return this.versionManager.versions().map(version => ({
			version,
			count: version.id === activeId
				? this.activeCount()
				: (local.get(version.id) ?? 0) + (account.get(version.id)?.planCount ?? 0),
		}));
	});

	/** Other versions with plans, most plans first. */
	public readonly elsewhere: Signal<VersionPlanTotal[]> = computed(() => {
		const activeId = this.versionManager.activeVersion()?.id ?? null;
		return this.totals()
			.filter(total => total.version.id !== activeId && total.count > 0)
			.sort((a, b) => b.count - a.count);
	});

	public constructor(
		private readonly versionManager: VersionManager,
		private readonly planManager: PlanManager,
		private readonly planCounts: PlanCountsService,
		private readonly auth: AuthService,
		storage: AppStorage,
		plannerLocation: PlannerLocationService,
	)
	{
		this.localStore = new LocalPlanStoreBackend(storage, versionManager, plannerLocation);
		effect(() => {
			this.versionManager.versions();
			this.versionManager.activeVersion();
			this.auth.isAuthenticated();
			untracked(() => this.refresh(true));
		});
	}

	public countFor(versionId: string): number
	{
		return this.totals().find(total => total.version.id === versionId)?.count ?? 0;
	}

	/** The open version is live already; this re-reads the others, at most once a minute unless forced. */
	public refresh(force = false): void
	{
		const now = Date.now();
		if (!force && now - this.lastRefresh < VersionPlanCounter.REFRESH_GAP_MS) {
			return;
		}
		this.lastRefresh = now;
		const activeId = this.versionManager.activeVersion()?.id ?? null;
		const counts = new Map<string, number>();
		for (const version of this.versionManager.versions()) {
			if (version.id !== activeId) {
				counts.set(version.id, this.localStore.countPlans(version.id));
			}
		}
		this.localCountsSignal.set(counts);
		this.planCounts.refresh();
	}

}
