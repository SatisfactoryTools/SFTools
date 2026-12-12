import {HttpErrorResponse} from '@angular/common/http';
import {Signal, WritableSignal, computed, signal} from '@angular/core';
import {concat, defer, Observable, of, Subject, throwError} from 'rxjs';
import {catchError, map, switchMap, tap, toArray} from 'rxjs/operators';
import {FoldersApiService} from '@src/Model/API/FoldersApiService';
import {PlansApiService} from '@src/Model/API/PlansApiService';
import {FolderTreeSchema} from '@src/Model/API/Schema/Plans/FolderTreeSchema';
import {PlanSchema} from '@src/Model/API/Schema/Plans/PlanSchema';
import {VersionManager} from '@src/Model/Data/VersionManager';
import {Folder} from '@src/Model/Planner/Folder';
import {PlanConflict} from '@src/Model/Planner/PlanConflict';
import {PlanDataSerializer} from '@src/Model/Planner/PlanDataSerializer';
import {Plan} from '@src/Model/Planner/Plan';
import {PlanRevisionConflict} from '@src/Model/Planner/PlanRevisionConflict';
import {PlanSettingsNormalizer} from '@src/Model/Planner/PlanSettingsNormalizer';
import {PlanStore} from '@src/Model/Planner/PlanStore';
import {PlanSyncFailure} from '@src/Model/Planner/PlanSyncFailure';
import {PlanSyncStatus} from '@src/Model/Planner/PlanSyncStatus';
import {DataBackend} from '@src/Model/Sync/DataBackend';
import {SaveRetrySchedule} from '@src/Model/Sync/SaveRetrySchedule';
import {SyncReporter} from '@src/Model/Sync/SyncReporter';
import {SyncedStore} from '@src/Model/Sync/SyncedStore';

export class PlanApiDataBackend implements DataBackend<PlanStore>, SyncReporter<PlanStore>
{

	private static readonly DEBOUNCE = 1000;

	/**
	 * What the server is known to hold, entry by entry. Each request that succeeds updates its own entry, so a run that
	 * fails halfway is resumed by the next one instead of repeating the creates that already went through.
	 */
	private readonly syncedFolders = new Map<string, Folder>();
	private readonly syncedPlans = new Map<string, Plan>();
	/** Canvas gestures mutate the graph in place, so the synced objects alias them; only strings frozen at sync time detect the change. */
	private readonly lastSyncedData = new Map<string, string>();
	private readonly lastSyncedFolderData = new Map<string, string>();
	/** Server revision counters for plans AND folders (UUIDs never collide). */
	private readonly serverRevisions = new Map<string, number>();

	private pending: PlanStore | null = null;
	private lastAttempt: PlanStore | null = null;
	private running = false;
	private debounceTimer: ReturnType<typeof setTimeout> | null = null;
	/** The version the queued store belongs to: a version switch must not send it to the next one. */
	private pendingVersionId: string | null = null;

	private readonly retrySchedule = new SaveRetrySchedule(() => this.run());

	private readonly statusSignal: WritableSignal<PlanSyncStatus> = signal('saved');
	public readonly status: Signal<PlanSyncStatus> = this.statusSignal.asReadonly();

	private readonly failureSignal: WritableSignal<PlanSyncFailure | null> = signal(null);
	public readonly failure: Signal<PlanSyncFailure | null> = this.failureSignal.asReadonly();

	private readonly unsavedPlanIdsSignal: WritableSignal<ReadonlySet<string>> = signal(new Set());
	/** Plans with edits the server does not have yet. */
	public readonly unsavedPlanIds: Signal<ReadonlySet<string>> = this.unsavedPlanIdsSignal.asReadonly();

	private readonly conflictSignal: WritableSignal<PlanConflict | null> = signal(null);
	public readonly conflict: Signal<PlanConflict | null> = this.conflictSignal.asReadonly();

	public readonly nextAttempt: Signal<number | null> = this.retrySchedule.nextAttempt;

	public readonly idle: Signal<boolean> = computed(() => this.statusSignal() === 'saved');

	private readonly syncedSubject = new Subject<SyncedStore<PlanStore>>();
	public readonly synced: Observable<SyncedStore<PlanStore>> = this.syncedSubject.asObservable();

	public constructor(
		private readonly plansApi: PlansApiService,
		private readonly foldersApi: FoldersApiService,
		private readonly versionManager: VersionManager,
	)
	{
	}

	public load(): Observable<PlanStore | null>
	{
		const versionId = this.versionManager.activeVersion()?.id;
		if (!versionId) {
			return of(null);
		}
		return this.fetchStore(versionId).pipe(
			tap(store => {
				this.resetQueue();
				this.syncedFolders.clear();
				this.syncedPlans.clear();
				this.serverRevisions.clear();
				this.lastSyncedData.clear();
				this.lastSyncedFolderData.clear();
				store.folders.forEach(folder => this.adoptFolder(folder));
				store.plans.forEach(plan => this.adoptPlan(plan));
			}),
		);
	}

	/** The account's current plans, without touching what this backend believes is synced. */
	public fetchRemote(): Observable<PlanStore | null>
	{
		const versionId = this.versionManager.activeVersion()?.id;
		return versionId ? this.fetchStore(versionId) : of(null);
	}

	public save(data: PlanStore): Observable<void>
	{
		this.pending = data;
		this.pendingVersionId = this.versionManager.activeVersion()?.id ?? null;
		if (this.statusSignal() === 'saved') {
			this.statusSignal.set('saving');
		}
		if (this.debounceTimer !== null) {
			clearTimeout(this.debounceTimer);
		}
		this.debounceTimer = setTimeout(() => {
			this.debounceTimer = null;
			this.run();
		}, PlanApiDataBackend.DEBOUNCE);
		return of(void 0);
	}

	public clear(): Observable<void>
	{
		return of(void 0);
	}

	public retryNow(): void
	{
		if (this.conflictSignal() !== null) {
			return;
		}
		this.retrySchedule.reset();
		this.run();
	}

	public serverRevision(id: string): number | null
	{
		return this.serverRevisions.get(id) ?? null;
	}

	public syncedPlan(id: string): Plan | null
	{
		return this.syncedPlans.get(id) ?? null;
	}

	public syncedFolder(id: string): Folder | null
	{
		return this.syncedFolders.get(id) ?? null;
	}

	public syncedPlanIds(): string[]
	{
		return [...this.syncedPlans.keys()];
	}

	public syncedFolderIds(): string[]
	{
		return [...this.syncedFolders.keys()];
	}

	/** The server's copy becomes the baseline: the store that holds it then has nothing to send for it. */
	public adoptPlan(plan: Plan): void
	{
		this.syncedPlans.set(plan.id, plan);
		this.lastSyncedData.set(plan.id, PlanDataSerializer.plan(plan));
		if (plan.revision !== null) {
			this.serverRevisions.set(plan.id, plan.revision);
		}
	}

	/** The server's revision without its content: the next run sends this side's copy over it. */
	public adoptRevision(remote: Plan): void
	{
		this.syncedPlans.set(remote.id, remote);
		this.lastSyncedData.delete(remote.id);
		if (remote.revision !== null) {
			this.serverRevisions.set(remote.id, remote.revision);
		}
	}

	public adoptFolder(folder: Folder): void
	{
		this.syncedFolders.set(folder.id, folder);
		this.lastSyncedFolderData.set(folder.id, PlanDataSerializer.folder(folder));
		if (folder.revision !== null) {
			this.serverRevisions.set(folder.id, folder.revision);
		}
	}

	/** Gone from the server: the next run creates it again if the store still holds it. */
	public forget(id: string): void
	{
		this.syncedPlans.delete(id);
		this.syncedFolders.delete(id);
		this.lastSyncedData.delete(id);
		this.lastSyncedFolderData.delete(id);
		this.serverRevisions.delete(id);
	}

	/** The newer copy was looked at and the user picked one; the store saved since (or the one that ran into it) goes out now. */
	public settleConflict(): void
	{
		this.conflictSignal.set(null);
		this.pending ??= this.lastAttempt;
		this.statusSignal.set('saving');
		this.run();
	}

	private resetQueue(): void
	{
		if (this.debounceTimer !== null) {
			clearTimeout(this.debounceTimer);
			this.debounceTimer = null;
		}
		this.retrySchedule.reset();
		this.pending = null;
		this.lastAttempt = null;
		this.pendingVersionId = null;
		this.conflictSignal.set(null);
		this.failureSignal.set(null);
		this.unsavedPlanIdsSignal.set(new Set());
		this.statusSignal.set('saved');
	}

	private run(): void
	{
		if (this.running || this.conflictSignal() !== null) {
			return;
		}
		const store = this.pending ?? (this.failureSignal() !== null ? this.lastAttempt : null);
		if (store === null) {
			return;
		}
		const versionId = this.versionManager.activeVersion()?.id ?? null;
		// lastAttempt is kept so the run repeats once a version is active.
		if (versionId === null || (this.pendingVersionId !== null && this.pendingVersionId !== versionId)) {
			return;
		}
		this.pending = null;
		this.lastAttempt = store;
		this.running = true;
		this.statusSignal.set(this.failureSignal() !== null ? 'waiting' : 'saving');
		this.unsavedPlanIdsSignal.set(this.unsavedIn(store));
		this.syncToApi(versionId, store).subscribe({
			next: () => {
				this.running = false;
				this.retrySchedule.reset();
				this.failureSignal.set(null);
				this.syncedSubject.next({scope: versionId, data: store});
				if (this.pending !== null) {
					this.statusSignal.set('saving');
					this.run();
					return;
				}
				this.lastAttempt = null;
				this.unsavedPlanIdsSignal.set(new Set());
				this.statusSignal.set('saved');
			},
			error: (err: unknown) => {
				this.running = false;
				this.onRunFailed(versionId, store, err);
			},
		});
	}

	private onRunFailed(versionId: string, store: PlanStore, err: unknown): void
	{
		this.unsavedPlanIdsSignal.set(this.unsavedIn(this.pending ?? store));
		if (err instanceof PlanRevisionConflict) {
			const local = store.plans.find(plan => plan.id === err.planId);
			this.fetchPlan(versionId, err.planId).subscribe({
				next: remote => {
					if (remote === null || local === undefined) {
						// Deleted elsewhere: this device's copy is created again, nothing to ask.
						this.forget(err.planId);
						this.retryNow();
						return;
					}
					this.conflictSignal.set({local, remote});
					this.statusSignal.set('conflict');
				},
				error: (fetchErr: unknown) => this.waitAndRetry(fetchErr),
			});
			return;
		}
		console.error('Plan API sync failed:', err);
		this.waitAndRetry(err);
	}

	private waitAndRetry(err: unknown): void
	{
		const status = err instanceof HttpErrorResponse ? err.status : 0;
		const message = err instanceof HttpErrorResponse && status >= 400 && status < 500 && typeof err.error?.error === 'string'
			? err.error.error as string
			: null;
		this.failureSignal.set({offline: status === 0, message});
		this.statusSignal.set('waiting');
		this.retrySchedule.schedule();
	}

	private unsavedIn(store: PlanStore): ReadonlySet<string>
	{
		const ids = new Set<string>();
		for (const plan of store.plans) {
			const synced = this.syncedPlans.get(plan.id);
			if (synced === undefined
				|| synced.name !== plan.name
				|| synced.folderId !== plan.folderId
				|| synced.parentPlanId !== plan.parentPlanId
				|| (synced.linkAccess ?? true) !== (plan.linkAccess ?? true)
				|| this.lastSyncedData.get(plan.id) !== PlanDataSerializer.plan(plan)) {
				ids.add(plan.id);
			}
		}
		return ids;
	}

	private fetchStore(versionId: string): Observable<PlanStore>
	{
		return this.plansApi.listPlans(versionId).pipe(
			map(response => {
				const folders: Folder[] = [];
				const plans: Plan[] = [];

				const processPlan = (schema: PlanSchema): void => {
					plans.push(this.hydratePlan(schema));
					(schema.subplans ?? []).forEach(processPlan);
				};

				const processFolder = (schema: FolderTreeSchema, parentId: string | null): void => {
					folders.push(this.hydrateFolder(schema, parentId));
					schema.plans.forEach(processPlan);
					schema.children.forEach(child => processFolder(child, schema.id));
				};

				response.folders.forEach(f => processFolder(f, null));
				response.plans.forEach(processPlan);
				return {folders, plans};
			}),
		);
	}

	private fetchPlan(versionId: string, id: string): Observable<Plan | null>
	{
		return this.plansApi.getPlan(versionId, id).pipe(
			map(schema => this.hydratePlan(schema)),
			catchError((err: unknown) => err instanceof HttpErrorResponse && err.status === 404 ? of(null) : throwError(() => err)),
		);
	}

	private syncToApi(versionId: string, newStore: PlanStore): Observable<void>
	{
		const serializedData = new Map(newStore.plans.map(p => [p.id, PlanDataSerializer.plan(p)]));
		const serializedFolderData = new Map(newStore.folders.map(f => [f.id, PlanDataSerializer.folder(f)]));
		const newFolderIds = new Set(newStore.folders.map(f => f.id));
		const newPlanIds = new Set(newStore.plans.map(p => p.id));

		const ops: Observable<unknown>[] = [];

		// Depth order: parents must exist before their children.
		newStore.folders
			.filter(f => !this.syncedFolders.has(f.id))
			.sort((a, b) => this.folderDepth(a.id, newStore.folders) - this.folderDepth(b.id, newStore.folders))
			.forEach(f => ops.push(defer(() => this.foldersApi.createFolder(versionId, f.id, f.name, f.parentId, serializedFolderData.get(f.id)!)).pipe(
				tap(res => this.markFolderSynced(f, serializedFolderData.get(f.id)!, res.revision)),
				catchError((err: unknown) => this.isStatus(err, 409) ? of(this.assumeFolderExists(f)) : throwError(() => err)),
			)));

		newStore.folders.forEach(f => {
			const synced = this.syncedFolders.get(f.id);
			if (!synced) return;

			const needsUpdate = synced.name !== f.name
				|| serializedFolderData.get(f.id) !== this.lastSyncedFolderData.get(f.id);
			if (needsUpdate) {
				ops.push(defer(() => this.updateFolder(versionId, f, serializedFolderData.get(f.id)!, true)));
			}
			if (synced.parentId !== f.parentId) {
				ops.push(defer(() => this.foldersApi.moveFolder(versionId, f.id, f.parentId)).pipe(
					tap(() => this.syncedFolders.set(f.id, {...this.syncedFolders.get(f.id)!, parentId: f.parentId})),
				));
			}
		});

		// Only top-level deletions (the server cascades to children), sent last: a plan moved out of a folder in the same sync must leave before the cascade would take it along.
		const folderDeletes: Observable<unknown>[] = [];
		[...this.syncedFolders.values()]
			.filter(f => !newFolderIds.has(f.id))
			.filter(f => f.parentId === null || newFolderIds.has(f.parentId) || !this.syncedFolders.has(f.parentId))
			.forEach(f => folderDeletes.push(defer(() => this.foldersApi.deleteFolder(versionId, f.id)).pipe(
				catchError((err: unknown) => this.isStatus(err, 404) ? of(void 0) : throwError(() => err)),
				tap(() => this.forgetFolderTree(f.id)),
			)));

		newStore.plans
			.filter(p => !this.syncedPlans.has(p.id))
			.sort((a, b) => this.planDepth(a.id, newStore.plans) - this.planDepth(b.id, newStore.plans))
			.forEach(p => ops.push(defer(() => this.plansApi.createPlan(
				versionId, p.id, p.name, p.folderId, p.parentPlanId,
				serializedData.get(p.id)!,
				p.linkAccess,
			)).pipe(
				tap(res => this.markPlanSynced(p, serializedData.get(p.id)!, res.revision)),
				catchError((err: unknown) => this.isStatus(err, 409) ? this.adoptExisting(versionId, p.id) : throwError(() => err)),
			)));

		newStore.plans.forEach(p => {
			const synced = this.syncedPlans.get(p.id);
			if (!synced) return;

			const needsDataUpdate =
				synced.name !== p.name ||
				// linkAccess is a column of its own, not part of the data JSON.
				(synced.linkAccess ?? true) !== (p.linkAccess ?? true) ||
				serializedData.get(p.id) !== this.lastSyncedData.get(p.id);

			if (needsDataUpdate) {
				ops.push(defer(() => this.plansApi.updatePlan(versionId, p.id, this.serverRevisions.get(p.id) ?? 0, {
					name: p.name,
					data: serializedData.get(p.id)!,
					linkAccess: p.linkAccess ?? true,
				})).pipe(
					tap(res => this.markPlanSynced({...p, folderId: this.syncedPlans.get(p.id)?.folderId ?? p.folderId, parentPlanId: this.syncedPlans.get(p.id)?.parentPlanId ?? p.parentPlanId}, serializedData.get(p.id)!, res.revision)),
					catchError((err: unknown) => {
						if (this.isStatus(err, 409)) {
							return throwError(() => new PlanRevisionConflict(p.id));
						}
						if (this.isStatus(err, 404)) {
							this.forget(p.id);
							return throwError(() => new PlanRevisionConflict(p.id));
						}
						return throwError(() => err);
					}),
				));
			}

			if (synced.folderId !== p.folderId || synced.parentPlanId !== p.parentPlanId) {
				ops.push(defer(() => p.parentPlanId !== null
					? this.plansApi.movePlanToParent(versionId, p.id, p.parentPlanId)
					: this.plansApi.movePlan(versionId, p.id, p.folderId)).pipe(
					tap(() => {
						const current = this.syncedPlans.get(p.id);
						if (current) {
							this.syncedPlans.set(p.id, {...current, folderId: p.folderId, parentPlanId: p.parentPlanId});
						}
					}),
				));
			}
		});

		// Skip plans a folder or parent-plan cascade already deletes.
		[...this.syncedPlans.values()]
			.filter(p => !newPlanIds.has(p.id))
			.filter(p => !(p.folderId !== null && !newFolderIds.has(p.folderId) && this.syncedFolders.has(p.folderId)))
			.filter(p => !(p.parentPlanId !== null && !newPlanIds.has(p.parentPlanId) && this.syncedPlans.has(p.parentPlanId)))
			.forEach(p => ops.push(defer(() => this.plansApi.deletePlan(versionId, p.id)).pipe(
				catchError((err: unknown) => this.isStatus(err, 404) ? of(void 0) : throwError(() => err)),
				tap(() => this.forgetPlanTree(p.id)),
			)));

		ops.push(...folderDeletes);

		if (ops.length === 0) {
			return of(void 0);
		}
		return concat(...ops).pipe(toArray(), map(() => void 0));
	}

	/** Folders hold settings, not hand-made graphs: another session's change loses to this one, as account settings do. */
	private updateFolder(versionId: string, f: Folder, data: string, retryOnConflict: boolean): Observable<unknown>
	{
		return this.foldersApi.updateFolder(versionId, f.id, this.serverRevisions.get(f.id) ?? 0, {name: f.name, data}).pipe(
			tap(res => this.markFolderSynced({...f, parentId: this.syncedFolders.get(f.id)?.parentId ?? f.parentId}, data, res.revision)),
			catchError((err: unknown) => {
				const current = err instanceof HttpErrorResponse ? err.error?.currentRevision : undefined;
				if (retryOnConflict && this.isStatus(err, 409) && typeof current === 'number') {
					this.serverRevisions.set(f.id, current);
					return this.updateFolder(versionId, f, data, false);
				}
				return throwError(() => err);
			}),
		);
	}

	/** The create went through on an earlier run whose answer was lost: what the server holds becomes the baseline, and the next run sends the difference. */
	private adoptExisting(versionId: string, id: string): Observable<unknown>
	{
		return this.fetchPlan(versionId, id).pipe(tap(remote => {
			if (remote !== null) {
				this.adoptPlan(remote);
				this.pending ??= this.lastAttempt;
			}
		}));
	}

	/** Created by a run whose answer never arrived. Its revision is unknown, so the next run's update learns it from the conflict answer. */
	private assumeFolderExists(folder: Folder): void
	{
		this.syncedFolders.set(folder.id, folder);
		this.lastSyncedFolderData.delete(folder.id);
		this.pending ??= this.lastAttempt;
	}

	private markPlanSynced(plan: Plan, data: string, revision: number): void
	{
		this.syncedPlans.set(plan.id, plan);
		this.lastSyncedData.set(plan.id, data);
		this.serverRevisions.set(plan.id, revision);
	}

	private markFolderSynced(folder: Folder, data: string, revision: number): void
	{
		this.syncedFolders.set(folder.id, folder);
		this.lastSyncedFolderData.set(folder.id, data);
		this.serverRevisions.set(folder.id, revision);
	}

	private forgetFolderTree(folderId: string): void
	{
		const folders = [...this.syncedFolders.values()];
		const folderIds = new Set([folderId]);
		let grew = true;
		while (grew) {
			grew = false;
			for (const folder of folders) {
				if (folder.parentId !== null && folderIds.has(folder.parentId) && !folderIds.has(folder.id)) {
					folderIds.add(folder.id);
					grew = true;
				}
			}
		}
		[...this.syncedPlans.values()]
			.filter(plan => plan.folderId !== null && folderIds.has(plan.folderId))
			.forEach(plan => this.forgetPlanTree(plan.id));
		folderIds.forEach(id => this.forget(id));
	}

	private forgetPlanTree(planId: string): void
	{
		[...this.syncedPlans.values()]
			.filter(plan => plan.parentPlanId === planId)
			.forEach(plan => this.forgetPlanTree(plan.id));
		this.forget(planId);
	}

	private isStatus(err: unknown, status: number): boolean
	{
		return err instanceof HttpErrorResponse && err.status === status;
	}

	private hydrateFolder(schema: FolderTreeSchema, parentId: string | null): Folder
	{
		let data: {settings?: Folder['settings']; fixedGroups?: Folder['fixedGroups']; resourcePool?: boolean; order?: number} = {};
		try {
			data = JSON.parse(schema.data) as typeof data;
		} catch {
			// malformed data - treat as inheriting
		}
		return {
			id: schema.id,
			name: schema.name,
			parentId,
			settings: data.settings ? PlanSettingsNormalizer.normalize(data.settings) : null,
			fixedGroups: data.settings ? data.fixedGroups ?? [] : [],
			resourcePool: data.resourcePool ?? false,
			order: data.order,
			revision: schema.revision,
		};
	}

	private hydratePlan(schema: PlanSchema): Plan
	{
		let data: {settings?: Plan['settings']; requests?: Plan['requests']; inputs?: Plan['inputs']; graph?: Plan['graph']; metadata?: Plan['metadata']; iconClassName?: Plan['iconClassName']; autoName?: boolean; autoIcon?: boolean; order?: number} = {};
		try {
			data = JSON.parse(schema.data) as typeof data;
		} catch {
			// malformed data - use defaults
		}

		return {
			id: schema.id,
			name: schema.name,
			folderId: schema.folder,
			parentPlanId: schema.parent,
			settings: PlanSettingsNormalizer.normalize({
				...data.settings,
				calculationMode: data.settings?.calculationMode ?? 'automatic',
			}),
			requests: data.requests ?? [],
			inputs: data.inputs ?? [],
			graph: data.graph ?? null,
			metadata: {
				graphDirty: data.metadata?.graphDirty ?? false,
				achievedMaximums: data.metadata?.achievedMaximums,
				recalculationNeeded: data.metadata?.recalculationNeeded,
				calculationFailure: data.metadata?.calculationFailure,
			},
			iconClassName: data.iconClassName,
			autoName: data.autoName,
			autoIcon: data.autoIcon,
			order: data.order,
			// Plans stored before the column existed come back without it - those are open.
			linkAccess: schema.linkAccess ?? true,
			revision: schema.revision,
		};
	}

	private folderDepth(id: string, folders: Folder[]): number
	{
		const folder = folders.find(f => f.id === id);
		if (!folder || folder.parentId === null) return 0;
		return 1 + this.folderDepth(folder.parentId, folders);
	}

	private planDepth(id: string, plans: Plan[]): number
	{
		const plan = plans.find(p => p.id === id);
		if (!plan || plan.parentPlanId === null) return 0;
		return 1 + this.planDepth(plan.parentPlanId, plans);
	}

}
