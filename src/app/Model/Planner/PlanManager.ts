import {Injectable, Optional, Signal, computed, signal} from '@angular/core';
import {toObservable} from '@angular/core/rxjs-interop';
import {Observable, Subject, distinctUntilChanged, map, skip} from 'rxjs';
import {AuthService} from '@src/Model/Auth/AuthService';
import {FoldersApiService} from '@src/Model/API/FoldersApiService';
import {PlansApiService} from '@src/Model/API/PlansApiService';
import {VersionManager} from '@src/Model/Data/VersionManager';
import {DesktopBridge} from '@src/Model/Desktop/DesktopBridge';
import {ConnectivityService} from '@src/Model/Network/ConnectivityService';
import {NotificationService} from '@src/Model/NotificationService';
import {OfflineMirrorFactory} from '@src/Model/Sync/OfflineMirrorFactory';
import {SyncableService} from '@src/Model/Sync/SyncableService';
import {UseLocalConflictResolver} from '@src/Model/Sync/UseLocalConflictResolver';
import {Folder} from '@src/Model/Planner/Folder';
import {FolderGroupMode} from '@src/Model/Planner/FolderGroupMode';
import {Graph} from '@src/Model/Planner/Graph/Graph';
import {LocalPlanStoreBackend} from '@src/Model/Planner/LocalPlanStoreBackend';
import {Plan} from '@src/Model/Planner/Plan';
import {PlanApiDataBackend} from '@src/Model/Planner/PlanApiDataBackend';
import {PlanLabelAssigner} from '@src/Model/Planner/PlanLabelAssigner';
import {PlanSettings} from '@src/Model/Planner/PlanSettings';
import {PlanStore} from '@src/Model/Planner/PlanStore';
import {PlanStoreOfflineMerger} from '@src/Model/Planner/PlanStoreOfflineMerger';
import {PlanStoreTree} from '@src/Model/Planner/PlanStoreTree';
import {PlanTree} from '@src/Model/Planner/PlanTree';
import {PlannerLocationService} from '@src/Model/Planner/PlannerLocationService';
import {PlanInput} from '@src/Model/Planner/PlanInput';
import {SpecialClasses} from '@src/Model/Planner/SpecialClasses';
import {ProductionRequest} from '@src/Model/Planner/ProductionRequest';
import {SettingsGroup} from '@src/Model/Planner/SettingsGroup';
import {SettingsManager} from '@src/Model/Settings/SettingsManager';
import {AppStorage} from '@src/Model/Storage/AppStorage';
import {SettingsGroups} from '@src/Model/Planner/SettingsGroups';

@Injectable({providedIn: 'root'})
export class PlanManager extends SyncableService<PlanStore>
{

	private static readonly EMPTY_STORE: PlanStore = {folders: [], plans: []};

	private readonly activePlanIdSignal = signal<string | null>(null);
	public readonly activePlanId: Signal<string | null> = this.activePlanIdSignal.asReadonly();

	private readonly activeFolderIdSignal = signal<string | null>(null);
	public readonly activeFolderId: Signal<string | null> = this.activeFolderIdSignal.asReadonly();

	public readonly plans: Signal<Plan[]> = computed(() => this.data().plans);
	public readonly folders: Signal<Folder[]> = computed(() => this.data().folders);

	/** Kept out of the synced store so the sync backends never see it. */
	private readonly sharedStoreSignal = signal<PlanStore>(PlanManager.EMPTY_STORE);
	public readonly sharedPlans: Signal<Plan[]> = computed(() => this.sharedStoreSignal().plans);
	public readonly sharedFolders: Signal<Folder[]> = computed(() => this.sharedStoreSignal().folders);
	public readonly sharedPlanTree: Signal<PlanTree> = computed(() => PlanStoreTree.build(this.sharedStoreSignal()));

	public readonly activePlan: Signal<Plan | null> = computed(() =>
		this.plans().find(p => p.id === this.activePlanId())
		?? this.sharedPlans().find(p => p.id === this.activePlanId())
		?? this.localPlans().find(p => p.id === this.activePlanId())
		?? null,
	);

	public readonly activePlanShared: Signal<boolean> = computed(() => {
		const id = this.activePlanId();
		return id !== null && this.sharedPlans().some(p => p.id === id);
	});

	public readonly activePlanLocal: Signal<boolean> = computed(() => {
		const id = this.activePlanId();
		return id !== null && this.localPlans().some(p => p.id === id);
	});

	public readonly activePlanReadOnly: Signal<boolean> = computed(() => this.activePlanShared() || this.activePlanLocal());

	public readonly activeFolder: Signal<Folder | null> = computed(() =>
		this.folders().find(f => f.id === this.activeFolderId()) ?? null,
	);

	public readonly activeSettings: Signal<PlanSettings | null> = computed(() => {
		const plan = this.activePlan();
		if (plan) {
			return plan.settings;
		}
		return this.activeFolder()?.settings ?? null;
	});

	/** Plans persisted before metadata existed lack it. */
	public readonly activePlanGraphDirty: Signal<boolean> = computed(() =>
		this.activePlan()?.metadata?.graphDirty ?? false,
	);

	public readonly planTree: Signal<PlanTree> = computed(() => PlanStoreTree.build(this.data()));

	// This device's localStorage plans while signed in; never merged into data().
	private readonly localStoreSignal = signal<PlanStore>(PlanManager.EMPTY_STORE);
	public readonly localPlans: Signal<Plan[]> = computed(() => this.localStoreSignal().plans);
	public readonly localFolders: Signal<Folder[]> = computed(() => this.localStoreSignal().folders);
	public readonly localPlanTree: Signal<PlanTree> = computed(() => PlanStoreTree.build(this.localStoreSignal()));
	public readonly isAuthenticated: Signal<boolean> = computed(() => this.authService.isAuthenticated());

	private readonly localPlanBackend: LocalPlanStoreBackend;

	private readonly loadedVersionIdSignal = signal<string | null>(null);

	/** Unlike loaded(), false while data() is a version-less empty store or still the previous version's. */
	public readonly loadedForActiveVersion: Signal<boolean> = computed(() => {
		const versionId = this.versionManager.activeVersion()?.id ?? null;
		return versionId !== null && this.loadedVersionIdSignal() === versionId;
	});

	private readonly scrubbedGraphsSubject = new Subject<string[]>();
	public readonly scrubbedGraphs: Observable<string[]> = this.scrubbedGraphsSubject.asObservable();

	/** Plans imported after a version switch but before this fires are wiped by the reload. */
	private readonly storeLoadedSubject = new Subject<string | null>();
	public readonly storeLoaded: Observable<string | null> = this.storeLoadedSubject.asObservable();

	public constructor(
		authService: AuthService,
		plansApiService: PlansApiService,
		foldersApiService: FoldersApiService,
		private readonly versionManager: VersionManager,
		notifications: NotificationService,
		plannerLocation: PlannerLocationService,
		private readonly settingsManager: SettingsManager,
		private readonly labels: PlanLabelAssigner,
		storage: AppStorage,
		connectivity: ConnectivityService,
		mirrors: OfflineMirrorFactory,
		@Optional() desktop: DesktopBridge | null,
	)
	{
		const localBackend = new LocalPlanStoreBackend(storage, versionManager, plannerLocation);
		const apiBackend = new PlanApiDataBackend(plansApiService, foldersApiService, versionManager, notifications, desktop !== null);
		// The desktop app keeps working on the account's plans while offline.
		const remoteBackend = mirrors.wrap<PlanStore>(
			apiBackend,
			apiBackend,
			'plans',
			new PlanStoreOfflineMerger(),
			'plans',
			() => versionManager.activeVersion()?.id ?? null,
		);
		super(
			authService,
			localBackend,
			remoteBackend,
			new UseLocalConflictResolver<PlanStore>(),
			PlanManager.EMPTY_STORE,
			notifications,
			'plans',
		);
		this.localPlanBackend = localBackend;
		// A localStorage load settles synchronously inside super(), before onLoaded can reach the signal.
		if (this.loaded()) {
			this.loadedVersionIdSignal.set(versionManager.activeVersion()?.id ?? null);
		}
		if (authService.isAuthenticated()) {
			this.refreshLocalStore();
		}

		// Keep a shared plan selected: opening a share switches the version.
		toObservable(versionManager.activeVersion).pipe(
			map(version => version?.id ?? null),
			distinctUntilChanged(),
			skip(1),
		).subscribe(() => {
			if (!this.activePlanShared()) {
				this.activePlanIdSignal.set(null);
				this.activeFolderIdSignal.set(null);
			}
			this.reload();
			if (authService.isAuthenticated()) {
				this.refreshLocalStore();
			}
		});

		if (desktop !== null) {
			this.reloadWhenBackOnline(connectivity.online);
		}
	}

	/** Between a version switch and its load, data() still holds the previous version's plans while the backends already write to the new one; saving then would copy plans across versions. */
	protected override persist(data: PlanStore): void
	{
		if (!this.loadedForActiveVersion()) {
			console.warn('Plans changed while another version was loading - not saved.');
			return;
		}
		super.persist(data);
	}

	protected override onLogin(): void
	{
		if (this.remoteBackend) {
			this.setActiveBackend(this.remoteBackend);
			this.loadFrom(this.remoteBackend);
		}
		this.refreshLocalStore();
	}

	protected override onLogout(): void
	{
		this.activePlanIdSignal.set(null);
		this.activeFolderIdSignal.set(null);
		this.setActiveBackend(this.localBackend);
		this.setData(PlanManager.EMPTY_STORE);
		this.localStoreSignal.set(PlanManager.EMPTY_STORE);
		this.loadFrom(this.localBackend);
	}

	private refreshLocalStore(): void
	{
		this.localPlanBackend.load().subscribe(store => this.localStoreSignal.set(store ?? PlanManager.EMPTY_STORE));
	}

	public findPlan(id: string): Plan | null
	{
		return this.plans().find(p => p.id === id)
			?? this.sharedPlans().find(p => p.id === id)
			?? this.localPlans().find(p => p.id === id)
			?? null;
	}

	protected override onLoaded(): void
	{
		// May run inside the base constructor, before these fields exist.
		const versionId = this.versionManager?.activeVersion()?.id ?? null;
		this.loadedVersionIdSignal?.set(versionId);
		this.storeLoadedSubject?.next(versionId);
	}

	public isSharedPlan(id: string): boolean
	{
		return this.sharedPlans().some(p => p.id === id);
	}

	public isLocalPlan(id: string): boolean
	{
		return this.localPlans().some(p => p.id === id);
	}

	public isReadOnlyPlan(id: string): boolean
	{
		return this.isSharedPlan(id) || this.isLocalPlan(id);
	}

	public loadSharedStore(folders: Folder[], plans: Plan[]): void
	{
		this.sharedStoreSignal.set({folders, plans});
	}

	public clearSharedStore(): void
	{
		if (this.activePlanShared()) {
			this.activePlanIdSignal.set(null);
		}
		this.sharedStoreSignal.set(PlanManager.EMPTY_STORE);
	}

	public importTree(folders: Folder[], plans: Plan[], root: {id: string; type: 'plan' | 'folder'} | null = null, folderId: string | null = null): void
	{
		this.mutate(store => {
			const placed = root === null ? {folders, plans} : PlanStoreTree.placeRoot(store, {folders, plans}, root, folderId);
			return {
				folders: [...store.folders, ...placed.folders],
				plans: [...store.plans, ...placed.plans.map(p => p.linkAccess === undefined ? {...p, linkAccess: true} : p)],
			};
		});
	}

	public moveLocalToAccount(id: string, type: 'plan' | 'folder', folderId: string | null = null): void
	{
		const {moved, rest} = PlanStoreTree.extractSubtree(this.localStoreSignal(), id, type);
		this.localStoreSignal.set(rest);
		this.localPlanBackend.save(rest).subscribe();
		const current = this.data();
		const placed = PlanStoreTree.placeRoot(current, moved, {id, type}, folderId);
		this.persist({folders: [...current.folders, ...placed.folders], plans: [...current.plans, ...placed.plans]});
	}

	public createFolder(name: string, parentId: string | null = null): Folder
	{
		const folder: Folder = {
			id: crypto.randomUUID(),
			name,
			parentId,
			settings: null,
			fixedGroups: [],
			resourcePool: false,
			order: PlanStoreTree.firstOrder(PlanStoreTree.orderedEntries(this.data(), parentId)),
			revision: null,
		};
		this.mutate(store => ({...store, folders: [...store.folders, folder]}));
		return folder;
	}

	public cloneFolder(id: string): Folder | null
	{
		const store = this.data();
		const original = store.folders.find(f => f.id === id);
		if (!original) {
			return null;
		}
		const {moved} = PlanStoreTree.extractSubtree(store, id, 'folder');
		const copy = PlanStoreTree.copyTree(moved.folders.map(f => f.id === id ? original : f), moved.plans);
		const root: Folder = {
			...copy.folders.find(f => f.id === copy.idMap.get(id))!,
			name: `Clone: ${original.name}`,
			order: PlanStoreTree.nextOrder(PlanStoreTree.orderedEntries(store, original.parentId)),
		};
		this.mutate(s => ({
			folders: [...s.folders, ...copy.folders.map(f => f.id === root.id ? root : f)],
			plans: [...s.plans, ...copy.plans],
		}));
		return root;
	}

	/** `name` is the shown name; the stored one may be blank. */
	public clonePlan(id: string, name: string): Plan | null
	{
		if (this.isReadOnlyPlan(id)) return null;
		const store = this.data();
		const original = store.plans.find(p => p.id === id);
		if (!original) {
			return null;
		}
		const {moved} = PlanStoreTree.extractSubtree(store, id, 'plan');
		const copy = PlanStoreTree.copyTree([], moved.plans.map(p => p.id === id ? original : p));
		const parentPlanId = original.parentPlanId;
		const root: Plan = {
			...copy.plans.find(p => p.id === copy.idMap.get(id))!,
			name: `Clone: ${name}`,
			autoName: false,
			folderId: parentPlanId === null ? original.folderId : null,
			parentPlanId,
			order: PlanStoreTree.nextOrder(parentPlanId === null
				? PlanStoreTree.orderedEntries(store, original.folderId)
				: PlanStoreTree.orderedPlans(store, original.folderId, parentPlanId)),
		};
		this.mutate(s => {
			const next: PlanStore = {
				...s,
				plans: [...s.plans, ...copy.plans.map(p => p.id === root.id ? root : p)],
			};
			return parentPlanId === null
				? next
				: PlanStoreTree.withSubplanNode(next, parentPlanId, root.id, root.name, id);
		});
		if (parentPlanId !== null) {
			this.notifyScrubbed([parentPlanId]);
		}
		return root;
	}

	public renameFolder(id: string, name: string): void
	{
		this.mutate(store => ({
			...store,
			folders: store.folders.map(f => f.id === id ? {...f, name} : f),
		}));
	}

	public deleteFolder(id: string): void
	{
		const store = this.data();
		const deletedIds = new Set([id, ...PlanStoreTree.collectDescendantIds(id, store.folders)]);

		const directPlanIds = store.plans
			.filter(p => p.folderId !== null && deletedIds.has(p.folderId))
			.map(p => p.id);
		const deletedPlanIds = new Set(
			directPlanIds.flatMap(planId => [planId, ...PlanStoreTree.collectDescendantPlanIds(planId, store.plans)]),
		);

		const scrubbed = PlanStoreTree.scrubSubplanNodes(store.plans.filter(p => !deletedPlanIds.has(p.id)), deletedPlanIds);

		this.mutate(() => ({
			folders: store.folders.filter(f => !deletedIds.has(f.id)),
			plans: scrubbed.plans,
		}));

		if (this.activePlanId() !== null && deletedPlanIds.has(this.activePlanId()!)) {
			this.activePlanIdSignal.set(null);
		}
		if (this.activeFolderId() !== null && deletedIds.has(this.activeFolderId()!)) {
			this.activeFolderIdSignal.set(null);
		}
		this.notifyScrubbed(scrubbed.scrubbedIds);
	}

	public createPlan(name: string = '', folderId: string | null = null): Plan
	{
		return this.insertPlan(name, folderId, null, this.effectiveFolderSettings(folderId));
	}

	public fixedFolderForFolder(folderId: string | null): Folder | null
	{
		return PlanStoreTree.fixedFolderForFolderIn(this.folders(), folderId);
	}

	public fixedFolderOf(plan: Plan): Folder | null
	{
		return this.fixedFolderForFolder(PlanStoreTree.topLevelFolderIdOf(plan, this.plans()));
	}

	public fixedGroupsOf(plan: Plan): readonly SettingsGroup[]
	{
		return this.fixedFolderOf(plan)?.fixedGroups ?? [];
	}

	public poolFolderOf(plan: Plan): Folder | null
	{
		const folder = this.fixedFolderOf(plan);
		return folder !== null && folder.resourcePool && folder.fixedGroups.includes('resources') ? folder : null;
	}

	public folderGroupMode(folder: Folder, group: SettingsGroup): FolderGroupMode
	{
		if (!folder.fixedGroups.includes(group)) {
			return 'default';
		}
		return group === 'resources' && folder.resourcePool ? 'pool' : 'fixed';
	}

	public fixGroupsBlocker(folderId: string): string | null
	{
		const folders = this.folders();
		const custom = PlanStoreTree.collectDescendantIds(folderId, folders)
			.map(id => folders.find(f => f.id === id))
			.filter((f): f is Folder => f !== undefined && f.settings !== null);
		if (custom.length > 0) {
			return `Remove the custom settings of ${custom.map(f => `"${f.name}"`).join(', ')} first. `
				+ 'A folder that fixes settings cannot contain folders with their own settings.';
		}
		return null;
	}

	public customSettingsBlocker(folderId: string): string | null
	{
		const folder = this.folders().find(f => f.id === folderId);
		const fixed = this.fixedFolderForFolder(folder?.parentId ?? null);
		return fixed ? `"${fixed.name}" fixes the settings for everything inside it. This folder cannot have its own.` : null;
	}

	public enableFolderSettings(folderId: string): void
	{
		if (this.customSettingsBlocker(folderId) === null) {
			this.setFolderSettings(folderId, this.effectiveFolderSettings(folderId));
		}
	}

	/** Tree order, which batch recalculation relies on. */
	public innerPlans(folderId: string): Plan[]
	{
		return PlanStoreTree.innerPlans(this.planTree(), folderId);
	}

	public setFolderGroupMode(folderId: string, group: SettingsGroup, mode: FolderGroupMode): void
	{
		this.mutate(store => {
			const folder = store.folders.find(f => f.id === folderId);
			if (!folder || folder.settings === null) {
				return store;
			}
			const fixedGroups = mode === 'default'
				? folder.fixedGroups.filter(g => g !== group)
				: folder.fixedGroups.includes(group) ? folder.fixedGroups : [...folder.fixedGroups, group];
			const resourcePool = group === 'resources' ? mode === 'pool' : folder.resourcePool;
			const updated: Folder = {...folder, fixedGroups, resourcePool};
			const next = {...store, folders: store.folders.map(f => f.id === folderId ? updated : f)};
			return PlanStoreTree.pushFixedSettings(next, updated, null);
		});
	}

	public setRecalculationNeeded(planIds: readonly string[], recalculationNeeded: boolean): void
	{
		const ids = new Set(planIds);
		this.mutate(store => ({
			...store,
			plans: store.plans.map(p => ids.has(p.id) && (p.metadata.recalculationNeeded ?? false) !== recalculationNeeded
				? {...p, metadata: {...p.metadata, recalculationNeeded: recalculationNeeded || undefined}}
				: p),
		}));
	}

	/** New subplans take every settings group from their parent until the user gives one its own values. */
	public createSubplan(name: string, parentPlanId: string): Plan
	{
		const parent = this.data().plans.find(p => p.id === parentPlanId);
		const base: PlanSettings = {
			...this.defaultSettings(),
			graph: parent?.settings.graph ? {...parent.settings.graph} : undefined,
			factorySite: parent?.settings.factorySite ? {...parent.settings.factorySite} : undefined,
			defaultGroupingMode: parent?.settings.defaultGroupingMode,
			parentGroups: [...SettingsGroups.all],
		};
		const settings = parent ? SettingsGroups.applyFromParent(base, parent.settings, SettingsGroups.all) : base;
		const fixed = parent ? this.fixedFolderOf(parent) : null;
		return this.insertPlan(name, null, parentPlanId, fixed?.settings
			? SettingsGroups.apply(settings, fixed.settings, fixed.fixedGroups)
			: settings);
	}

	public setActivePlan(id: string): void
	{
		this.activePlanIdSignal.set(id);
		this.activeFolderIdSignal.set(null);
	}

	public setActiveFolder(id: string | null): void
	{
		this.activeFolderIdSignal.set(id);
		this.activePlanIdSignal.set(null);
	}

	public updatePlan(updated: Plan): void
	{
		this.changePlan(updated.id, () => updated);
	}

	public setSettings(planId: string, settings: PlanSettings): void
	{
		if (this.isReadOnlyPlan(planId)) return;
		const plan = this.plans().find(p => p.id === planId);
		const fixed = plan ? this.fixedFolderOf(plan) : null;
		let effective = fixed?.settings
			? SettingsGroups.apply(settings, fixed.settings, fixed.fixedGroups)
			: settings;
		// Only setParentGroups changes which groups come from the parent: a reset or a copy of other settings keeps them.
		effective = {...effective, parentGroups: plan?.settings.parentGroups};
		const parent = plan?.parentPlanId ? this.plans().find(p => p.id === plan.parentPlanId) : undefined;
		if (plan && parent) {
			effective = SettingsGroups.applyFromParent(effective, parent.settings, SettingsGroups.parentGroupsOf({...plan, settings: effective}));
		}
		this.mutate(store => PlanStoreTree.pushParentSettings({
			...store,
			plans: store.plans.map(p => p.id === planId ? {...p, settings: effective} : p),
		}, planId));
	}

	/** Groups switched to "same as parent" take the parent's values right away. */
	public setParentGroups(planId: string, groups: readonly SettingsGroup[]): void
	{
		if (this.isReadOnlyPlan(planId)) return;
		this.mutate(store => {
			const plan = store.plans.find(p => p.id === planId);
			const parent = plan?.parentPlanId ? store.plans.find(p => p.id === plan.parentPlanId) : undefined;
			if (!plan || !parent) {
				return store;
			}
			const ordered = SettingsGroups.all.filter(group => groups.includes(group));
			const settings = SettingsGroups.applyFromParent({...plan.settings, parentGroups: ordered}, parent.settings, ordered);
			const changed = SettingsGroups.differ(plan.settings, settings, SettingsGroups.all);
			const updated: Plan = {
				...plan,
				settings,
				metadata: changed && plan.graph ? {...plan.metadata, recalculationNeeded: true} : plan.metadata,
			};
			return PlanStoreTree.pushParentSettings({...store, plans: store.plans.map(p => p.id === planId ? updated : p)}, planId);
		});
	}

	public setFolderSettings(folderId: string, settings: PlanSettings | null): void
	{
		this.mutate(store => {
			const folder = store.folders.find(f => f.id === folderId);
			if (!folder) {
				return store;
			}
			const updated: Folder = settings === null
				? {...folder, settings: null, fixedGroups: [], resourcePool: false}
				: {...folder, settings};
			const next = {...store, folders: store.folders.map(f => f.id === folderId ? updated : f)};
			return PlanStoreTree.pushFixedSettings(next, updated, null);
		});
	}

	public patchActiveSettings(patch: Partial<PlanSettings>): void
	{
		const settings = this.activeSettings();
		if (settings === null) {
			return;
		}
		this.updateActiveSettings({...settings, ...patch});
	}

	public updateActiveSettings(settings: PlanSettings): void
	{
		if (this.activePlanReadOnly()) return;
		const plan = this.activePlan();
		if (plan) {
			this.setSettings(plan.id, settings);
			return;
		}
		const folder = this.activeFolder();
		if (folder && folder.settings) {
			this.setFolderSettings(folder.id, settings);
		}
	}

	public effectiveFolderSettings(folderId: string | null): PlanSettings
	{
		const folders = this.folders();
		const seen = new Set<string>();
		let id = folderId;
		while (id !== null && !seen.has(id)) {
			seen.add(id);
			const folder = folders.find(f => f.id === id);
			if (!folder) {
				break;
			}
			if (folder.settings) {
				return this.cloneSettings(folder.settings);
			}
			id = folder.parentId;
		}
		return this.defaultSettings();
	}

	public cloneSettings(settings: PlanSettings): PlanSettings
	{
		return PlanStoreTree.cloneSettings(settings);
	}

	public setRequests(planId: string, requests: ProductionRequest[]): void
	{
		this.changePlan(planId, p => ({...p, requests: [...requests]}));
	}

	public setInputs(planId: string, inputs: PlanInput[]): void
	{
		this.changePlan(planId, p => ({...p, inputs: [...inputs]}));
	}

	public setGraph(planId: string, graph: Graph | null, graphDirty?: boolean): void
	{
		this.changePlan(planId, p => ({
			...p,
			graph,
			metadata: graphDirty === undefined
				? p.metadata
				: {...p.metadata, graphDirty, recalculationNeeded: graphDirty ? p.metadata.recalculationNeeded : undefined},
		}));
	}

	/** One write, so watchers see a resized plan's graph, requests and inputs change together. */
	public setPlanContent(planId: string, content: {graph: Graph | null; requests: ProductionRequest[]; inputs: PlanInput[]}): void
	{
		this.changePlan(planId, p => ({...p, graph: content.graph, requests: [...content.requests], inputs: [...content.inputs]}));
	}

	public setAchievedMaximums(planId: string, achievedMaximums: Record<string, number> | undefined): void
	{
		this.changePlan(planId, p => ({...p, metadata: {...p.metadata, achievedMaximums}}));
	}

	/** The canvas mutates the graph in place, so a fresh plan identity is enough. */
	public touchGraph(planId: string): void
	{
		this.changePlan(planId, p => ({...p}));
	}

	public deletePlan(id: string): void
	{
		if (this.isReadOnlyPlan(id)) return;
		const store = this.data();
		const deletedIds = new Set([id, ...PlanStoreTree.collectDescendantPlanIds(id, store.plans)]);
		const scrubbed = PlanStoreTree.scrubSubplanNodes(store.plans.filter(p => !deletedIds.has(p.id)), deletedIds);
		this.mutate(s => ({...s, plans: scrubbed.plans}));
		if (this.activePlanIdSignal() !== null && deletedIds.has(this.activePlanIdSignal()!)) {
			this.activePlanIdSignal.set(null);
		}
		this.notifyScrubbed(scrubbed.scrubbedIds);
	}

	/** One write, so the parent never syncs with the subplan node gone but the subplan still there. */
	public dissolveSubplan(subplanId: string, parentGraph: Graph): void
	{
		if (this.isReadOnlyPlan(subplanId)) return;
		const parentId = this.data().plans.find(p => p.id === subplanId)?.parentPlanId ?? null;
		if (parentId === null) return;
		let scrubbedIds: string[] = [];
		this.mutate(store => {
			const siblings = PlanStoreTree.orderedPlans(store, null, parentId).filter(p => p.id !== subplanId);
			const start = PlanStoreTree.nextOrder(siblings);
			const promoted = new Map(PlanStoreTree.orderedPlans(store, null, subplanId).map((child, i): [string, Plan] => [
				child.id,
				{...child, parentPlanId: parentId, order: start === undefined ? child.order : start + i},
			]));
			const plans = store.plans
				.filter(p => p.id !== subplanId)
				.map(p => p.id === parentId
					? {...p, graph: parentGraph, metadata: {...p.metadata, graphDirty: true}}
					: promoted.get(p.id) ?? p);
			const scrubbed = PlanStoreTree.scrubSubplanNodes(plans, new Set([subplanId]));
			scrubbedIds = scrubbed.scrubbedIds;
			return {...store, plans: scrubbed.plans};
		});
		if (this.activePlanIdSignal() === subplanId) {
			this.activePlanIdSignal.set(null);
		}
		this.notifyScrubbed(scrubbedIds);
	}

	public renamePlan(id: string, name: string): void
	{
		this.changePlan(id, p => ({...p, name, autoName: name.trim() === ''}));
	}

	public setPlanLinkAccess(id: string, linkAccess: boolean): void
	{
		if (this.isReadOnlyPlan(id)) return;
		this.mutate(store => {
			const affected = new Set([id, ...PlanStoreTree.collectDescendantPlanIds(id, store.plans)]);
			return {
				...store,
				plans: store.plans.map(p => affected.has(p.id) ? {...p, linkAccess} : p),
			};
		});
	}

	public setPlanIcon(id: string, iconClassName: string | null): void
	{
		this.changePlan(id, p => ({...p, iconClassName, autoIcon: false}));
	}

	public resetPlanIcon(id: string): void
	{
		this.changePlan(id, p => ({...p, autoIcon: true}));
	}

	public movePlan(planId: string, folderId: string | null): void
	{
		this.placePlan(planId, folderId, null, null);
	}

	public placePlan(planId: string, folderId: string | null, parentPlanId: string | null, index: number | null): void
	{
		if (this.isReadOnlyPlan(planId)) return;
		if (parentPlanId !== null && (parentPlanId === planId || PlanStoreTree.collectDescendantPlanIds(planId, this.plans()).includes(parentPlanId))) {
			return;
		}
		const previousParentId = this.data().plans.find(p => p.id === planId)?.parentPlanId ?? null;
		const touchedParents = previousParentId === parentPlanId
			? []
			: [previousParentId, parentPlanId].filter((id): id is string => id !== null);
		this.mutate(store => {
			const plan = store.plans.find(p => p.id === planId);
			if (!plan) {
				return store;
			}
			const siblings: (Folder | Plan)[] = parentPlanId === null
				? PlanStoreTree.orderedEntries(store, folderId).filter(e => e.id !== planId)
				: PlanStoreTree.orderedPlans(store, folderId, parentPlanId).filter(p => p.id !== planId);
			const moved: Plan = {...plan, folderId: parentPlanId === null ? folderId : null, parentPlanId};
			const placed = index === null
				? [...siblings, {...moved, order: PlanStoreTree.nextOrder(siblings)}]
				: PlanStoreTree.withOrders([...siblings.slice(0, index), moved, ...siblings.slice(index)]);
			let next = PlanStoreTree.withEntries(store, placed);
			if (previousParentId !== parentPlanId) {
				if (previousParentId !== null) {
					next = PlanStoreTree.scrubSubplanNodesIn(next, previousParentId, new Set([planId]));
				}
				if (parentPlanId !== null) {
					next = PlanStoreTree.withSubplanNode(next, parentPlanId, planId, plan.name, null);
				}
			}
			const fixed = PlanStoreTree.fixedFolderForFolderIn(next.folders, parentPlanId === null ? folderId : PlanStoreTree.topLevelFolderIdOf(moved, next.plans));
			if (fixed) {
				next = PlanStoreTree.pushFixedSettings(next, fixed, new Set([planId, ...PlanStoreTree.collectDescendantPlanIds(planId, next.plans)]));
			}
			// Under a new parent, the groups it takes from its parent come from that one now.
			return parentPlanId !== null && previousParentId !== parentPlanId ? PlanStoreTree.pushParentSettings(next, parentPlanId) : next;
		});
		this.notifyScrubbed(touchedParents);
	}

	public moveFolder(folderId: string, newParentId: string | null): void
	{
		this.placeFolder(folderId, newParentId, null);
	}

	public placeFolder(folderId: string, newParentId: string | null, index: number | null): void
	{
		const store = this.data();
		const descendantIds = PlanStoreTree.collectDescendantIds(folderId, store.folders);
		if (newParentId !== null && (newParentId === folderId || descendantIds.includes(newParentId))) {
			return;
		}
		this.mutate(s => {
			const folder = s.folders.find(f => f.id === folderId);
			if (!folder) {
				return s;
			}
			const siblings = PlanStoreTree.orderedEntries(s, newParentId).filter(e => e.id !== folderId);
			const moved: Folder = {...folder, parentId: newParentId};
			const placed = index === null
				? [...siblings, {...moved, order: PlanStoreTree.nextOrder(siblings)}]
				: PlanStoreTree.withOrders([...siblings.slice(0, index), moved, ...siblings.slice(index)]);
			let next: PlanStore = PlanStoreTree.withEntries(s, placed);

			const fixed = PlanStoreTree.fixedFolderForFolderIn(next.folders, newParentId);
			if (fixed) {
				const stripped = new Set([folderId, ...descendantIds]);
				next = {
					...next,
					folders: next.folders.map(f => stripped.has(f.id) && f.settings !== null
						? {...f, settings: null, fixedGroups: [], resourcePool: false}
						: f),
				};
				const movedPlanIds = new Set(next.plans
					.filter(p => p.parentPlanId === null && p.folderId !== null && stripped.has(p.folderId))
					.flatMap(p => [p.id, ...PlanStoreTree.collectDescendantPlanIds(p.id, next.plans)]));
				next = PlanStoreTree.pushFixedSettings(next, fixed, movedPlanIds);
			}
			return next;
		});
	}

	public siblingPlans(folderId: string | null, parentPlanId: string | null): Plan[]
	{
		return PlanStoreTree.orderedPlans(this.data(), folderId, parentPlanId);
	}

	public siblingEntries(folderId: string | null): (Folder | Plan)[]
	{
		return PlanStoreTree.orderedEntries(this.data(), folderId);
	}

	public folderIdOfPlan(plan: Plan): string | null
	{
		return PlanStoreTree.topLevelFolderIdOf(plan, this.plans());
	}

	public static bySiblingOrder(a: {order?: number; name: string}, b: {order?: number; name: string}): number
	{
		return PlanStoreTree.bySiblingOrder(a, b);
	}

	private changePlan(id: string, change: (plan: Plan) => Plan): void
	{
		if (this.isReadOnlyPlan(id)) return;
		this.mutate(store => ({
			...store,
			plans: store.plans.map(p => p.id === id ? change(p) : p),
		}));
	}

	private mutate(updater: (store: PlanStore) => PlanStore): void
	{
		const store = updater(this.data());
		this.persist({...store, plans: store.plans.map(plan => this.labels.assign(plan))});
	}

	public subplansOf(planId: string): Plan[]
	{
		const plans = this.data().plans;
		const ids = new Set(PlanStoreTree.collectDescendantPlanIds(planId, plans));
		return plans.filter(p => ids.has(p.id));
	}

	/** Undo/redo: only graph, requests and inputs are restored - name, settings and tree place are not graph history. */
	public reconcileSubplans(parentId: string, target: Plan[]): void
	{
		if (this.isReadOnlyPlan(parentId)) return;
		const store = this.data();
		const currentIds = new Set(PlanStoreTree.collectDescendantPlanIds(parentId, store.plans));
		const targetIds = new Set(target.map(p => p.id));
		const missing = target.filter(p => !currentIds.has(p.id)).map(p => ({...p, revision: null}));
		const extraIds = new Set([...currentIds].filter(id => !targetIds.has(id)));
		const snapshots = new Map(target.filter(p => currentIds.has(p.id)).map(p => [p.id, p]));
		const missingIds = new Set(missing.map(p => p.id));
		// Inlining a subplan moves its own subplans up a level; they must follow it back (undo) and out again (redo).
		const reparented = (plan: Plan, snapshot: Plan): boolean => snapshot.parentPlanId !== plan.parentPlanId
			&& (missingIds.has(snapshot.parentPlanId ?? '') || extraIds.has(plan.parentPlanId ?? ''));
		const changed = store.plans.some(plan => {
			const snapshot = snapshots.get(plan.id);
			return snapshot !== undefined && (PlanStoreTree.contentDiffers(plan, snapshot) || reparented(plan, snapshot));
		});
		if (missing.length === 0 && extraIds.size === 0 && !changed) {
			return;
		}
		const scrubbed = PlanStoreTree.scrubSubplanNodes(store.plans.filter(p => !extraIds.has(p.id)), extraIds);
		const restored = scrubbed.plans.map(current => {
			const snapshot = snapshots.get(current.id);
			const plan = snapshot !== undefined && reparented(current, snapshot)
				? {...current, parentPlanId: snapshot.parentPlanId, order: snapshot.order}
				: current;
			return snapshot !== undefined && PlanStoreTree.contentDiffers(plan, snapshot)
				? {
					...plan,
					graph: snapshot.graph,
					requests: structuredClone(snapshot.requests),
					inputs: structuredClone(snapshot.inputs),
					metadata: structuredClone(snapshot.metadata),
				}
				: plan;
		});
		this.mutate(s => ({...s, plans: [...restored, ...missing]}));
		if (this.activePlanIdSignal() !== null && extraIds.has(this.activePlanIdSignal()!)) {
			this.activePlanIdSignal.set(null);
		}
		this.notifyScrubbed(scrubbed.scrubbedIds);
	}

	private notifyScrubbed(planIds: string[]): void
	{
		if (planIds.length > 0) {
			this.scrubbedGraphsSubject.next(planIds);
		}
	}

	private insertPlan(name: string, folderId: string | null, parentPlanId: string | null, settings: PlanSettings): Plan
	{
		const plan: Plan = {
			id: crypto.randomUUID(),
			name,
			folderId,
			parentPlanId,
			settings,
			requests: [],
			inputs: [],
			graph: null,
			metadata: {graphDirty: false},
			autoName: name.trim() === '',
			autoIcon: true,
			linkAccess: true,
			order: parentPlanId === null ? PlanStoreTree.firstOrder(PlanStoreTree.orderedEntries(this.data(), folderId)) : PlanStoreTree.nextOrder(PlanStoreTree.orderedPlans(this.data(), folderId, parentPlanId)),
			revision: null,
		};
		this.mutate(store => ({...store, plans: [...store.plans, plan]}));
		return plan;
	}

	public defaultSettings(): PlanSettings
	{
		// Water stays unlimited: its extractors need no node.
		const worldLimits = this.versionManager.activeVersionData()?.worldLimits ?? null;
		if (worldLimits === null) {
			return {calculationMode: 'automatic'};
		}
		const limits = {...worldLimits};
		delete limits[SpecialClasses.WaterItem];
		return {
			calculationMode: 'automatic',
			...(Object.keys(limits).length > 0 ? {resourceLimits: limits} : {}),
		};
	}

}
