import {PlanDeletion} from '@src/Model/Planner/PlanDeletion';
import {Plural} from '@src/Model/Plural';
import {AfterViewChecked, Component, ElementRef, HostListener, OnDestroy, Signal, ViewChild, ChangeDetectionStrategy, computed, effect, signal, untracked} from '@angular/core';
import {PlanSyncStatusComponent} from '@src/Components/Planner/Sync/PlanSyncStatusComponent';
import {PluralPipe} from '@src/Components/Common/PluralPipe';
import {PluralWordPipe} from '@src/Components/Common/PluralWordPipe';
import {toObservable} from '@angular/core/rxjs-interop';
import {NgTemplateOutlet} from '@angular/common';
import {Router, RouterLink} from '@angular/router';
import {FormsModule} from '@angular/forms';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {faCaretDown, faCaretRight, faClockRotateLeft, faCloudArrowUp, faEllipsisVertical, faFileExport, faFileImport, faFolderPlus, faLaptop, faLayerGroup, faLink, faPlus, faShareNodes, faSquareMinus, faSquarePlus, faTriangleExclamation, faXmark, faArrowRightToBracket} from '@fortawesome/free-solid-svg-icons';
import {AppTooltipDirective} from '@src/Components/Common/AppTooltipDirective';
import {SupporterBadgeComponent} from '@src/Components/Supporters/SupporterBadgeComponent';
import {InfoNoteComponent} from '@src/Components/Common/InfoNoteComponent';
import {LongPressContextMenuDirective} from '@src/Components/Common/LongPressContextMenuDirective';
import {LongPressDragDirective} from '@src/Components/Common/LongPressDragDirective';
import {CollapsibleSections} from '@src/Components/Common/CollapsibleSections';
import {IconPickerDialogComponent} from '@src/Components/Common/IconPickerDialogComponent';
import {TruncateTitleDirective} from '@src/Components/Common/TruncateTitleDirective';
import {ImportOldPlansDialogComponent} from '@src/Components/Planner/Panels/Plans/ImportOldPlansDialogComponent';
import {OldPlanImporter} from '@src/Model/OldTools/OldPlanImporter';
import {OldToolsImportRequest} from '@src/Model/OldTools/OldToolsImportRequest';
import {OldToolsImportRequestService} from '@src/Model/OldTools/OldToolsImportRequestService';
import {PlannerContextMenuService} from '@src/Components/Planner/ContextMenu/PlannerContextMenuService';
import {EditState} from '@src/Components/Planner/Panels/Plans/EditState';
import {FolderContextMenu} from '@src/Components/Planner/Panels/Plans/FolderContextMenu';
import {LocalItemContextMenu} from '@src/Components/Planner/Panels/Plans/LocalItemContextMenu';
import {PlanContextMenu} from '@src/Components/Planner/Panels/Plans/PlanContextMenu';
import {PlanTreeMenuHost} from '@src/Components/Planner/Panels/Plans/PlanTreeMenuHost';
import {HotkeyItem} from '@src/Model/Hotkeys/HotkeyItem';
import {HotkeyItemSource} from '@src/Model/Hotkeys/HotkeyItemSource';
import {HotkeyRegistration} from '@src/Model/Hotkeys/HotkeyRegistration';
import {HotkeyService} from '@src/Model/Hotkeys/HotkeyService';
import {VisitedShareContextMenu} from '@src/Components/Planner/Panels/Plans/VisitedShareContextMenu';
import {VersionManager} from '@src/Model/Data/VersionManager';
import {ClipboardService} from '@src/Model/ClipboardService';
import {NotificationService} from '@src/Model/NotificationService';
import {Plan} from '@src/Model/Planner/Plan';
import {ShareDialogService} from '@src/Components/Planner/Share/ShareDialogService';
import {PlanIconResolver} from '@src/Model/Planner/PlanIconResolver';
import {PlanManager} from '@src/Model/Planner/PlanManager';
import {PlanNameResolver} from '@src/Model/Planner/PlanNameResolver';
import {PlanTreeFolder} from '@src/Model/Planner/PlanTreeFolder';
import {PlanTreePlan} from '@src/Model/Planner/PlanTreePlan';
import {SettingsGroups} from '@src/Model/Planner/SettingsGroups';
import {ActiveShareManager} from '@src/Model/Shares/ActiveShareManager';
import {ShareTreeCache} from '@src/Model/Shares/ShareTreeCache';
import {ShareTreeNode} from '@src/Model/Shares/ShareTreeNode';
import {VisitedShare} from '@src/Model/Shares/VisitedShare';
import {VisitedSharesManager} from '@src/Model/Shares/VisitedSharesManager';
import {PublicUrlService} from '@src/Model/Desktop/PublicUrlService';
import {AppPlatform} from '@src/Model/Desktop/AppPlatform';
import {Version} from '@src/Model/API/Schema/Version';
import {VersionPlanCounter} from '@src/Model/Planner/VersionPlanCounter';
import {VersionPlanTotal} from '@src/Model/Planner/VersionPlanTotal';
import {LocalItem} from '@src/Components/Planner/Panels/Plans/LocalItem';
import {PlanCreator} from '@src/Components/Planner/Panels/Plans/PlanCreator';
import {PlanTreeDragController} from '@src/Components/Planner/Panels/Plans/PlanTreeDragController';
import {SharedTreeItem} from '@src/Components/Planner/Panels/Plans/SharedTreeItem';
import {TreeItem} from '@src/Components/Planner/Panels/Plans/TreeItem';
import {ContextMenuItem} from '@src/Components/Planner/ContextMenu/ContextMenuItem';
import {PlanSectionContextMenu} from '@src/Components/Planner/Panels/Plans/PlanSectionContextMenu';
import {PlanTreeIconComponent} from '@src/Components/Planner/Panels/Plans/PlanTreeIconComponent';
import {ImportFolderName} from '@src/Model/PlanFiles/ImportFolderName';
import {PlanFileDialogService} from '@src/Model/PlanFiles/PlanFileDialogService';
import {ConfirmDialogService} from '@src/Components/Common/ConfirmDialogService';
import {MoveToDialogComponent} from '@src/Components/Planner/Panels/Plans/MoveToDialogComponent';
import {PlanSelectionContextMenu} from '@src/Components/Planner/Panels/Plans/PlanSelectionContextMenu';
import {PlanTreeEntry} from '@src/Components/Planner/Panels/Plans/PlanTreeEntry';
import {PlanTreeMover} from '@src/Components/Planner/Panels/Plans/PlanTreeMover';
import {PlanTreeSelection} from '@src/Components/Planner/Panels/Plans/PlanTreeSelection';
import {PlanTreeSelectionHost} from '@src/Components/Planner/Panels/Plans/PlanTreeSelectionHost';
import {TreeKeyboardNavigator} from '@src/Components/Planner/Panels/Plans/TreeKeyboardNavigator';
import {TreeNavRow} from '@src/Components/Planner/Panels/Plans/TreeNavRow';
import {PlannerContextMenu} from '@src/Components/Planner/ContextMenu/PlannerContextMenu';
import {PanelLayoutService} from '@src/Components/Planner/Panel/PanelLayoutService';
import {CalculatorTabStateService} from '@src/Components/Planner/Panels/Calculator/CalculatorTabStateService';
import {FolderSettingsDisclosure} from '@src/Components/Planner/Panels/Calculator/Folder/FolderSettingsDisclosure';
import {FolderContentsText} from '@src/Model/Planner/FolderContentsText';

@Component({
	selector: 'planner-plans',
	changeDetection: ChangeDetectionStrategy.Eager,
	templateUrl: './PlannerPlansComponent.html',
	styleUrl: './PlannerPlansComponent.scss',
	providers: [PlanTreeDragController, PlanTreeSelection],
	imports: [RouterLink, PlanSyncStatusComponent, FormsModule, NgTemplateOutlet, FaIconComponent, AppTooltipDirective, IconPickerDialogComponent, ImportOldPlansDialogComponent, TruncateTitleDirective, InfoNoteComponent, LongPressContextMenuDirective, LongPressDragDirective, SupporterBadgeComponent, PlanTreeIconComponent, PluralPipe, PluralWordPipe, MoveToDialogComponent],
})
export class PlannerPlansComponent implements AfterViewChecked, OnDestroy, PlanTreeMenuHost, PlanTreeSelectionHost, HotkeyItemSource
{

	public static readonly ROOT_ID = PlanCreator.ROOT_SECTION;
	private static readonly LOCAL_ID = '__local__';
	private static readonly SHARED_ID = '__shared__';

	public readonly faCaretDown = faCaretDown;
	public readonly faCaretRight = faCaretRight;
	public readonly faEllipsisVertical = faEllipsisVertical;
	public readonly faTriangleExclamation = faTriangleExclamation;
	public readonly faFileImport = faFileImport;
	public readonly faFolderPlus = faFolderPlus;
	public readonly faLaptop = faLaptop;
	public readonly faLayerGroup = faLayerGroup;
	public readonly faLink = faLink;
	public readonly faPlus = faPlus;
	public readonly faShareNodes = faShareNodes;
	public readonly faXmark = faXmark;
	public readonly faArrowRightToBracket = faArrowRightToBracket;

	private readonly moveRequestSignal = signal<{entries: readonly PlanTreeEntry[]; title: string} | null>(null);
	public readonly moveRequest = this.moveRequestSignal.asReadonly();

	/** The row of each tree that Tab lands on; arrows move it. */
	private readonly focusedKeySignal = signal<Record<'root' | 'local' | 'shared', string | null>>({root: null, local: null, shared: null});

	/** Set while an F2 rename runs, so Enter or Escape put the focus back on the row. */
	private renameReturnKey: string | null = null;

	public readonly activePlanId: Signal<string | null>;
	public readonly activeFolderId: Signal<string | null>;

	public readonly foldState: CollapsibleSections;
	private readonly editStateSignal = signal<EditState | null>(null);
	public readonly editState: Signal<EditState | null> = this.editStateSignal.asReadonly();
	public editValue: string = '';

	private needsFocus = false;

	@ViewChild('editInput') private editInputRef?: ElementRef<HTMLInputElement>;

	/** Signed in and the account's plans did not load: a plan made now could not be saved. */
	public readonly createBlocked: Signal<boolean> = computed(() =>
		this.planManager.isAuthenticated() && this.planManager.loadFailed() && !this.planManager.loading());

	public readonly plansLoading: Signal<boolean> = computed(() => this.planManager.loading() || !this.planManager.loadedForActiveVersion());

	/** Until then the tree still holds the previous version's plans, or nothing at all. */
	public readonly plansPending: Signal<boolean> = computed(() => !this.planManager.loadedForActiveVersion() || (this.planManager.loading() && this.rootEmpty()));

	public readonly treeItems: Signal<TreeItem[]> = computed(() => {
		const tree = this.planManager.planTree();
		if (!this.foldState.isOpen(PlannerPlansComponent.ROOT_ID) || this.plansPending()) return [];
		return this.flattenTree(tree.entries, this.editStateSignal());
	});

	private flattenTree(entries: (PlanTreeFolder | PlanTreePlan)[], editing: EditState | null): TreeItem[]
	{
		const items: TreeItem[] = [];

		const isFolderEditing = (id: string): boolean =>
			editing?.mode === 'rename-folder' && editing.targetId === id;
		const isPlanEditing = (id: string): boolean =>
			editing?.mode === 'rename-plan' && editing.targetId === id;

		// PlanManager puts new folders and plans first among their siblings, so the input sits where the created row will appear.
		const addCreateInput = (parentId: string | null, depth: number): void => {
			if (editing && editing.parentId === parentId && (editing.mode === 'new-folder' || editing.mode === 'new-plan')) {
				items.push({type: 'input', depth, mode: editing.mode === 'new-folder' ? 'folder' : 'plan', parentId});
			}
		};

		const addPlan = (node: PlanTreePlan, depth: number): void => {
			const isOpen = this.foldState.isOpen(node.plan.id);
			items.push({
				type: 'plan',
				depth,
				plan: node.plan,
				isEditing: isPlanEditing(node.plan.id),
				hasSubplans: node.subplans.length > 0,
				isOpen,
				isSubplan: node.plan.parentPlanId !== null,
			});
			if (!isOpen) return;

			node.subplans.forEach(sub => addPlan(sub, depth + 1));
		};

		const addFolder = (node: PlanTreeFolder, depth: number): void => {
			const isOpen = this.foldState.isOpen(node.folder.id);
			items.push({
				type: 'folder',
				depth,
				id: node.folder.id,
				name: node.folder.name,
				isOpen,
				isEditing: isFolderEditing(node.folder.id),
				fixedSummary: SettingsGroups.fixedSummaryOf(node.folder),
			});
			if (!isOpen) return;

			addCreateInput(node.folder.id, depth + 1);
			node.entries.forEach(entry => addEntry(entry, depth + 1));
		};

		const addEntry = (entry: PlanTreeFolder | PlanTreePlan, depth: number): void =>
			'folder' in entry ? addFolder(entry, depth) : addPlan(entry, depth);

		addCreateInput(null, 0);
		entries.forEach(entry => addEntry(entry, 0));

		return items;
	}

	public readonly rootNavRows: Signal<TreeNavRow[]> = computed(() => this.treeItems().flatMap(item => {
		if (item.type === 'input') {
			return [];
		}
		return [item.type === 'folder'
			? {key: item.id, level: item.depth + 1, expandable: true, expanded: item.isOpen}
			: {key: item.plan.id, level: item.depth + 1, expandable: item.hasSubplans, expanded: item.isOpen}];
	}));

	/** Rows in the order shown, for Shift-click ranges. */
	public readonly rootEntries: Signal<PlanTreeEntry[]> = computed(() => this.treeItems().flatMap(item => {
		if (item.type === 'input') {
			return [];
		}
		return [item.type === 'folder' ? {type: 'folder' as const, id: item.id} : {type: 'plan' as const, id: item.plan.id}];
	}));

	public readonly localNavRows: Signal<TreeNavRow[]> = computed(() => this.localTreeItems()
		.map(item => ({key: item.id, level: item.depth + 1, expandable: item.hasChildren, expanded: item.isOpen})));

	public readonly sharedNavRows: Signal<TreeNavRow[]> = computed(() => this.sharedList().flatMap(share => {
		const open = this.foldState.isOpen(share.share);
		const rows: TreeNavRow[] = [{key: share.share, level: 1, expandable: this.shareHasChildren(share.share), expanded: open}];
		if (open) {
			this.sharedTreeItemsOf(share.share).forEach(item => rows.push({key: item.key, level: item.depth + 2, expandable: item.hasChildren, expanded: item.isOpen}));
		}
		return rows;
	}));

	public readonly rootTabKey: Signal<string | null> = computed(() =>
		this.tabKeyOf(this.rootNavRows(), this.focusedKeySignal().root, this.activeFolderId() ?? this.activePlanId()));

	public readonly localTabKey: Signal<string | null> = computed(() =>
		this.tabKeyOf(this.localNavRows(), this.focusedKeySignal().local, this.activePlanId()));

	public readonly sharedTabKey: Signal<string | null> = computed(() =>
		this.tabKeyOf(this.sharedNavRows(), this.focusedKeySignal().shared, this.activeShareId()));

	private tabKeyOf(rows: readonly TreeNavRow[], focused: string | null, active: string | null): string | null
	{
		if (focused !== null && rows.some(row => row.key === focused)) {
			return focused;
		}
		if (active !== null && rows.some(row => row.key === active)) {
			return active;
		}
		return rows[0]?.key ?? null;
	}

	public readonly rootOpen: Signal<boolean> = computed(() => this.foldState.isOpen(PlannerPlansComponent.ROOT_ID));

	public readonly rootFoldableIds: Signal<string[]> = computed(() =>
		this.foldableIdsOf(this.planManager.planTree().entries));

	public readonly localFoldableIds: Signal<string[]> = computed(() =>
		this.foldableIdsOf(this.planManager.localPlanTree().entries));

	public readonly sharedFoldableIds: Signal<string[]> = computed(() => {
		const trees = this.shareTrees.trees();
		const ids: string[] = [];
		this.sharedList().forEach(share => {
			const root = trees.get(share.share);
			if (!root || root.children.length === 0) {
				return;
			}
			ids.push(share.share);
			const add = (node: ShareTreeNode): void => {
				if (node.children.length === 0) {
					return;
				}
				ids.push(share.share + ':' + node.id);
				node.children.forEach(add);
			};
			root.children.forEach(add);
		});
		return ids;
	});

	private foldableIdsOf(entries: (PlanTreeFolder | PlanTreePlan)[]): string[]
	{
		const ids: string[] = [];
		const addPlan = (node: PlanTreePlan): void => {
			if (node.subplans.length === 0) {
				return;
			}
			ids.push(node.plan.id);
			node.subplans.forEach(addPlan);
		};
		const addEntry = (entry: PlanTreeFolder | PlanTreePlan): void => {
			if ('folder' in entry) {
				ids.push(entry.folder.id);
				entry.entries.forEach(addEntry);
			} else {
				addPlan(entry);
			}
		};
		entries.forEach(addEntry);
		return ids;
	}

	public setAllFolds(ids: readonly string[], open: boolean): void
	{
		this.foldState.setMany(ids, open);
	}

	public readonly planCount: Signal<number> = computed(() => this.countPlans(this.planManager.planTree().entries));

	public readonly rootEmpty: Signal<boolean> = computed(() => this.planManager.planTree().entries.length === 0);

	public readonly localPlanCount: Signal<number> = computed(() => this.countPlans(this.planManager.localPlanTree().entries));

	public get currentUrl(): string
	{
		return this.router.url;
	}

	public versionLink(version: Version): string[]
	{
		return ['/', this.versionManager.urlSlug(version), 'planner'];
	}

	private countPlans(entries: (PlanTreeFolder | PlanTreePlan)[]): number
	{
		return entries.reduce((sum, entry) => sum + ('folder' in entry ? this.countPlans(entry.entries) : 1), 0);
	}
	public readonly localOpen: Signal<boolean> = computed(() => this.foldState.isOpen(PlannerPlansComponent.LOCAL_ID));
	public readonly sharedOpen: Signal<boolean> = computed(() => this.foldState.isOpen(PlannerPlansComponent.SHARED_ID));

	private readonly allShares: Signal<VisitedShare[]>;

	public readonly sharedList: Signal<VisitedShare[]> = computed(() => {
		const versionId = this.versionManager.activeVersion()?.id;
		return this.allShares().filter(share => share.version.id === versionId);
	});

	public readonly otherVersionShareCount: Signal<number> = computed(() => {
		const versionId = this.versionManager.activeVersion()?.id;
		return this.allShares().filter(share => share.version.id !== versionId).length;
	});

	public readonly showSharedSection: Signal<boolean> = computed(() => this.allShares().length > 0);

	/** Only people with plans in several versions need to be told which one they are looking at. */
	public readonly showVersionInHeader: Signal<boolean> = computed(() =>
		this.planManager.loadedForActiveVersion() && !this.rootEmpty() && this.versionPlans.elsewhere().length > 0);

	public readonly plansElsewhere: Signal<VersionPlanTotal[] | null> = computed(() => {
		const elsewhere = this.versionPlans.elsewhere();
		return elsewhere.length === 0 ? null : elsewhere;
	});

	public readonly activeVersionName: Signal<string> = computed(() => this.versionManager.activeVersion()?.name ?? 'this version');

	public readonly activeShareId: Signal<string | null>;

	public readonly sharedTreeItemsByShare: Signal<Map<string, SharedTreeItem[]>> = computed(() => {
		const trees = this.shareTrees.trees();
		const data = this.versionManager.activeVersionData();
		const result = new Map<string, SharedTreeItem[]>();
		this.sharedList().forEach(share => {
			const root = trees.get(share.share);
			if (!root) {
				return;
			}
			const items: SharedTreeItem[] = [];
			const add = (node: ShareTreeNode, depth: number, isSubplan: boolean): void => {
				const key = share.share + ':' + node.id;
				const isOpen = this.foldState.isOpen(key);
				items.push({
					kind: node.kind,
					depth,
					payloadId: node.id,
					key,
					name: node.kind === 'plan' ? this.planNames.displayNameOf(node.name) : node.name,
					iconHash: node.kind === 'plan' && node.iconClassName !== null ? data?.iconForClassName(node.iconClassName) ?? null : null,
					isSubplan,
					hasChildren: node.children.length > 0,
					isOpen,
				});
				if (isOpen) {
					node.children.forEach(child => add(child, depth + 1, node.kind === 'plan'));
				}
			};
			root.children.forEach(child => add(child, 0, root.kind === 'plan'));
			result.set(share.share, items);
		});
		return result;
	});

	public readonly sharedAncestorPayloadIds: Signal<Set<string>> = computed(() => {
		const shareId = this.activeShareId();
		const activeId = this.activeShare.activePayloadPlanId();
		const root = shareId !== null ? this.shareTrees.trees().get(shareId) : undefined;
		const ids = new Set<string>();
		if (!root || activeId === null) {
			return ids;
		}
		const pathTo = (node: ShareTreeNode, path: string[]): string[] | null => {
			if (node.id === activeId) {
				return path;
			}
			for (const child of node.children) {
				const found = pathTo(child, [...path, node.id]);
				if (found) {
					return found;
				}
			}
			return null;
		};
		(pathTo(root, []) ?? []).forEach(id => ids.add(id));
		return ids;
	});

	public readonly activeShareRootActive: Signal<boolean> = computed(() => {
		const root = this.activeShare.rootPlan();
		return root !== null && root.id === this.activePlanId();
	});

	public readonly showLocalSection: Signal<boolean> = computed(() =>
		this.planManager.isAuthenticated() && this.localTreeItems().length > 0);

	public readonly localTreeItems: Signal<LocalItem[]> = computed(() => {
		const tree = this.planManager.localPlanTree();
		const items: LocalItem[] = [];
		const addPlan = (node: PlanTreePlan, depth: number): void => {
			const isOpen = this.foldState.isOpen(node.plan.id);
			items.push({
				kind: 'plan',
				depth,
				id: node.plan.id,
				name: this.planNames.displayName(node.plan),
				iconHash: this.planIcons.iconHash(node.plan),
				isSubplan: node.plan.parentPlanId !== null,
				hasChildren: node.subplans.length > 0,
				isOpen,
			});
			if (isOpen) {
				node.subplans.forEach(sub => addPlan(sub, depth + 1));
			}
		};
		const addFolder = (node: PlanTreeFolder, depth: number): void => {
			const isOpen = this.foldState.isOpen(node.folder.id);
			items.push({
				kind: 'folder',
				depth,
				id: node.folder.id,
				name: node.folder.name,
				iconHash: null,
				isSubplan: false,
				hasChildren: node.entries.length > 0,
				isOpen,
			});
			if (isOpen) {
				node.entries.forEach(entry => addEntry(entry, depth + 1));
			}
		};
		const addEntry = (entry: PlanTreeFolder | PlanTreePlan, depth: number): void =>
			'folder' in entry ? addFolder(entry, depth) : addPlan(entry, depth);
		tree.entries.forEach(entry => addEntry(entry, 0));
		return items;
	});

	public readonly activeAncestorIds: Signal<Set<string>> = computed(() => {
		const ids = new Set<string>();
		const plans = [...this.planManager.plans(), ...this.planManager.sharedPlans(), ...this.planManager.localPlans()];
		const folders = [...this.planManager.folders(), ...this.planManager.sharedFolders(), ...this.planManager.localFolders()];

		let plan = plans.find(p => p.id === this.activePlanId()) ?? null;
		while (plan && plan.parentPlanId !== null) {
			plan = plans.find(p => p.id === plan!.parentPlanId) ?? null;
			if (plan) ids.add(plan.id);
		}

		let folderId = plan?.folderId
			?? (this.activeFolderId() !== null
				? folders.find(f => f.id === this.activeFolderId())?.parentId ?? null
				: null);
		while (folderId !== null) {
			ids.add(folderId);
			folderId = folders.find(f => f.id === folderId)?.parentId ?? null;
		}

		return ids;
	});

	private readonly iconPickerPlanIdSignal = signal<string | null>(null);
	public readonly iconPickerOpen: Signal<boolean> = computed(() => this.iconPickerPlanIdSignal() !== null);

	private hotkeyRegistration: HotkeyRegistration | null = null;

	private readonly fileDragOverSignal = signal(false);
	public readonly fileDragOver: Signal<boolean> = this.fileDragOverSignal.asReadonly();

	private readonly importDialogOpenSignal = signal(false);
	public readonly importDialogOpen: Signal<boolean> = this.importDialogOpenSignal.asReadonly();
	private readonly importDialogRequestSignal = signal<OldToolsImportRequest | null>(null);
	public readonly importDialogRequest: Signal<OldToolsImportRequest | null> = this.importDialogRequestSignal.asReadonly();

	public constructor(
		private readonly confirmDialog: ConfirmDialogService,
		protected readonly planManager: PlanManager,
		private readonly contextMenu: PlannerContextMenuService,
		protected readonly platform: AppPlatform,
		private readonly planIcons: PlanIconResolver,
		private readonly planNames: PlanNameResolver,
		private readonly versionManager: VersionManager,
		private readonly shareDialog: ShareDialogService,
		private readonly notifications: NotificationService,
		private readonly visitedShares: VisitedSharesManager,
		private readonly activeShare: ActiveShareManager,
		private readonly shareTrees: ShareTreeCache,
		public readonly hotkeys: HotkeyService,
		private readonly router: Router,
		private readonly elementRef: ElementRef<HTMLElement>,
		private readonly oldPlanImporter: OldPlanImporter,
		oldToolsImports: OldToolsImportRequestService,
		private readonly publicUrls: PublicUrlService,
		private readonly planCreator: PlanCreator,
		private readonly planFiles: PlanFileDialogService,
		private readonly clipboard: ClipboardService,
		public readonly drag: PlanTreeDragController,
		private readonly versionPlans: VersionPlanCounter,
		public readonly selection: PlanTreeSelection,
		private readonly mover: PlanTreeMover,
		private readonly layout: PanelLayoutService,
		private readonly calculatorTabs: CalculatorTabStateService,
		private readonly folderSettings: FolderSettingsDisclosure,
	)
	{
		versionPlans.refresh();
		this.foldState = planCreator.foldState;
		// The old-tools link parks its import request before this panel exists.
		effect(() => {
			const request = oldToolsImports.pending();
			if (request !== null) {
				untracked(() => {
					oldToolsImports.consume();
					this.openImportDialog(request);
				});
			}
		});
		this.hotkeyRegistration = hotkeys.registerSource(this);
		// A share visited on another device has no local tree snapshot yet - fetch it once.
		toObservable(visitedShares.visitedShares).subscribe(shares => shares.forEach(share => shareTrees.ensure(share.share)));
		this.activePlanId = planManager.activePlanId;
		this.activeFolderId = planManager.activeFolderId;
		this.allShares = visitedShares.visitedShares;
		this.activeShareId = activeShare.shareId;
	}

	public ngOnDestroy(): void
	{
		this.hotkeyRegistration?.unregister();
		this.hotkeyRegistration = null;
	}

	public hotkeyItems(): HotkeyItem[]
	{
		// Importing is not about any one plan, so it stays outside the read-only gate.
		const items: HotkeyItem[] = [
			{hotkey: 'plans.importOldTools', action: () => this.openImportDialog()},
			{hotkey: 'plans.importFile', action: () => this.planFiles.pickFile()},
		];
		// Lookups take the first match, so this fallback must stay behind the open plan's and folder's own export.
		const exportAll: HotkeyItem = {hotkey: 'plans.exportFile', action: () => this.exportAll('account')};
		if (this.planManager.activePlanReadOnly()) {
			return [...items, exportAll];
		}
		const folder = this.planManager.activeFolder();
		const plan = this.planManager.activePlan();
		// Ahead of the menus' own Delete: lookups take the first match, and the key skips the question that a click asks.
		if (folder) {
			items.push({hotkey: 'plans.delete', action: () => void this.deleteFolder(folder.id, folder.name, true)});
		} else if (plan) {
			items.push({hotkey: 'plans.delete', action: () => void this.deletePlan(plan, true)});
		}
		if (folder) {
			items.push(...new FolderContextMenu(folder.id, folder.name, this).getItems());
		}
		if (plan) {
			items.push(...new PlanContextMenu(plan, this.planNames.displayName(plan), this).getItems());
		}
		items.push(
			{hotkey: 'plans.newPlan', action: () => this.startCreatePlan(this.currentFolderId())},
			{hotkey: 'plans.newFolder', action: () => this.startCreateFolder(this.currentFolderId())},
			exportAll,
		);
		return items;
	}

	public sharePlan(plan: Plan): void
	{
		this.shareDialog.open({type: 'plan', id: plan.id, name: this.planNames.displayName(plan), device: false});
	}

	public shareFolder(id: string, name: string): void
	{
		this.shareDialog.open({type: 'folder', id, name, device: false});
	}

	public shareLocalItem(id: string, kind: 'plan' | 'folder', name: string): void
	{
		this.shareDialog.open({type: kind, id, name, device: true});
	}

	public exportPlan(plan: Plan): void
	{
		this.planFiles.openExport({source: 'account', target: {type: 'plan', id: plan.id}});
	}

	public exportFolder(id: string): void
	{
		this.planFiles.openExport({source: 'account', target: {type: 'folder', id}});
	}

	public exportLocalItem(id: string, kind: 'plan' | 'folder'): void
	{
		this.planFiles.openExport({source: 'local', target: {type: kind, id}});
	}

	public exportAll(source: 'account' | 'local'): void
	{
		this.planFiles.openExport({source, target: null});
	}

	/** Internal tree drags carry no files, so they never reach here as a file drop. */
	@HostListener('dragover', ['$event'])
	public onFileDragOver(event: DragEvent): void
	{
		if (!this.drag.dragging && event.dataTransfer?.types.includes('Files')) {
			event.preventDefault();
			event.dataTransfer.dropEffect = 'copy';
			this.fileDragOverSignal.set(true);
		}
	}

	@HostListener('dragleave', ['$event'])
	public onFileDragLeave(event: DragEvent): void
	{
		const related = event.relatedTarget as Node | null;
		if (related === null || !this.elementRef.nativeElement.contains(related)) {
			this.fileDragOverSignal.set(false);
		}
	}

	@HostListener('drop', ['$event'])
	public onFileDrop(event: DragEvent): void
	{
		this.fileDragOverSignal.set(false);
		const file = event.dataTransfer?.files?.[0];
		if (!this.drag.dragging && file) {
			event.preventDefault();
			void this.planFiles.openBlob(file);
		}
	}

	public openImportDialog(request: OldToolsImportRequest | null = null): void
	{
		this.importDialogRequestSignal.set(request);
		this.importDialogOpenSignal.set(true);
	}

	public closeImportDialog(): void
	{
		this.importDialogOpenSignal.set(false);
	}

	public onImportApply(plans: Plan[]): void
	{
		this.importDialogOpenSignal.set(false);
		if (plans.length === 0) {
			return;
		}
		const folder = this.oldPlanImporter.fileIntoFolder(plans, ImportFolderName.forDate(new Date()));
		this.oldPlanImporter.announce(plans.length, folder.name, 'Imported');
	}

	public planIconHash(plan: Plan): string | null
	{
		return this.planIcons.iconHash(plan);
	}

	public planDisplayName(plan: Plan): string
	{
		return this.planNames.displayName(plan);
	}

	public pickPlanIcon(plan: Plan): void
	{
		this.iconPickerPlanIdSignal.set(plan.id);
	}

	public resetPlanIcon(plan: Plan): void
	{
		this.planManager.resetPlanIcon(plan.id);
	}

	public onIconPicked(iconClassName: string | null): void
	{
		const planId = this.iconPickerPlanIdSignal();
		if (planId !== null) {
			this.planManager.setPlanIcon(planId, iconClassName);
		}
		this.iconPickerPlanIdSignal.set(null);
	}

	public closeIconPicker(): void
	{
		this.iconPickerPlanIdSignal.set(null);
	}

	public onFolderContextMenu(event: MouseEvent, folderId: string, folderName: string): void
	{
		event.preventDefault();
		event.stopPropagation();
		this.contextMenu.open(this.rowMenu(folderId, new FolderContextMenu(folderId, folderName, this)), event.clientX, event.clientY);
	}

	public onPlanContextMenu(event: MouseEvent, plan: Plan): void
	{
		event.preventDefault();
		event.stopPropagation();
		this.contextMenu.open(this.rowMenu(plan.id, new PlanContextMenu(plan, this.planNames.displayName(plan), this)), event.clientX, event.clientY);
	}

	/** A right-click on one of several picked rows acts on all of them; on any other row it drops the pick. */
	private rowMenu(id: string, single: PlannerContextMenu): PlannerContextMenu
	{
		if (this.selection.count() > 1 && this.selection.has(id)) {
			return new PlanSelectionContextMenu(this.selection.entries(), this);
		}
		if (this.selection.count() > 0 && !this.selection.has(id)) {
			this.selection.clear();
		}
		return single;
	}

	public onRowClick(event: MouseEvent, entry: PlanTreeEntry): void
	{
		this.setFocusedKey('root', entry.id);
		if (event.ctrlKey || event.metaKey) {
			this.selection.toggle(entry, this.currentEntry());
			return;
		}
		if (event.shiftKey) {
			this.selection.extendTo(entry, this.rootEntries(), this.currentEntry());
			return;
		}
		this.selection.clear(entry.id);
		if (entry.type === 'plan') {
			this.planManager.setActivePlan(entry.id);
			this.closeMobileDrawer();
		} else {
			this.selectFolder(entry.id);
		}
	}

	public isRowSelected(id: string): boolean
	{
		return this.selection.count() > 0 ? this.selection.has(id) : id === this.activePlanId() || id === this.activeFolderId();
	}

	private currentEntry(): PlanTreeEntry | null
	{
		const folderId = this.activeFolderId();
		if (folderId !== null) {
			return {type: 'folder', id: folderId};
		}
		const planId = this.activePlanId();
		return planId !== null && this.planManager.plans().some(plan => plan.id === planId) ? {type: 'plan', id: planId} : null;
	}

	public clearSelection(): void
	{
		this.selection.clear();
	}

	public onRowFocus(section: 'root' | 'local' | 'shared', key: string): void
	{
		this.setFocusedKey(section, key);
	}

	private setFocusedKey(section: 'root' | 'local' | 'shared', key: string): void
	{
		if (this.focusedKeySignal()[section] !== key) {
			this.focusedKeySignal.update(keys => ({...keys, [section]: key}));
		}
	}

	private focusRow(section: 'root' | 'local' | 'shared', key: string): void
	{
		this.setFocusedKey(section, key);
		const find = () => this.elementRef.nativeElement.querySelector<HTMLElement>(`[data-tree="${section}"] [data-tree-key="${CSS.escape(key)}"]`);
		const row = find();
		if (row !== null && row.offsetParent !== null) {
			row.focus();
			return;
		}
		// The row may only exist after the next render (a folder just opened, a rename input just closed).
		setTimeout(() => find()?.focus());
	}

	public onTreeKeydown(event: KeyboardEvent, section: 'root' | 'local' | 'shared'): void
	{
		const row = event.target as HTMLElement;
		const key = row.dataset['treeKey'];
		// A menu opened by mouse leaves focus on the row; the menu closes itself on this key.
		if (key === undefined || this.contextMenu.menu() !== null) {
			return;
		}
		if (event.key === 'Escape' && section === 'root' && this.selection.count() > 0) {
			event.preventDefault();
			event.stopPropagation();
			this.selection.clear(key);
			return;
		}
		const rows = section === 'root' ? this.rootNavRows() : section === 'local' ? this.localNavRows() : this.sharedNavRows();
		let action = TreeKeyboardNavigator.actionFor(event, rows, key);
		if (action === null) {
			return;
		}
		if (section !== 'root') {
			if (action.kind === 'extend') {
				action = {kind: 'focus', key: action.key};
			} else if (action.kind === 'rename' || action.kind === 'delete' || action.kind === 'toggle-select') {
				return;
			}
		}
		event.preventDefault();
		event.stopPropagation();
		switch (action.kind) {
			case 'focus':
				this.focusRow(section, action.key);
				break;
			case 'extend': {
				const entry = this.rootEntries().find(e => e.id === action.key);
				const from = this.rootEntries().find(e => e.id === key);
				if (entry && from) {
					if (this.selection.count() === 0) {
						this.selection.clear(key);
					}
					this.selection.extendTo(entry, this.rootEntries(), from);
				}
				this.focusRow(section, action.key);
				break;
			}
			case 'expand':
			case 'collapse':
				this.foldState.set(action.key, action.kind === 'expand');
				break;
			case 'toggle-select': {
				const entry = this.rootEntries().find(e => e.id === action.key);
				if (entry) {
					this.selection.toggle(entry, this.currentEntry());
				}
				break;
			}
			case 'open':
				this.openRow(section, action.key);
				break;
			case 'rename':
				this.renameRow(action.key);
				break;
			case 'delete':
				void this.deleteRow(action.key);
				break;
			case 'menu': {
				const rect = row.getBoundingClientRect();
				this.openRowMenu(section, action.key, rect.left + 24, rect.bottom, row);
				break;
			}
		}
	}

	private openRow(section: 'root' | 'local' | 'shared', key: string): void
	{
		if (section === 'root') {
			const entry = this.rootEntries().find(e => e.id === key);
			if (entry?.type === 'plan') {
				this.selection.clear(key);
				this.planManager.setActivePlan(key);
				this.closeMobileDrawer();
			} else if (entry?.type === 'folder') {
				this.selection.clear(key);
				this.planManager.setActiveFolder(key);
				this.closeMobileDrawer();
			}
			return;
		}
		if (section === 'local') {
			const item = this.localTreeItems().find(i => i.id === key);
			if (item?.kind === 'plan') {
				this.selectLocalItem(item);
			} else if (item) {
				this.toggleCollapse(item.id);
			}
			return;
		}
		const share = this.sharedList().find(s => s.share === key);
		if (share) {
			this.openVisitedShare(share);
			return;
		}
		for (const visited of this.sharedList()) {
			const item = this.sharedTreeItemsOf(visited.share).find(i => i.key === key);
			if (item?.kind === 'folder') {
				this.toggleCollapse(item.key);
			} else if (item) {
				this.selectSharedTreePlan(visited, item);
			}
		}
	}

	private renameRow(key: string): void
	{
		const folder = this.planManager.folders().find(f => f.id === key);
		const plan = folder ? null : this.planManager.findPlan(key);
		if (folder) {
			this.startRenameFolder(folder.id, folder.name);
		} else if (plan) {
			this.startRenamePlan(plan.id, plan.name);
		} else {
			return;
		}
		this.renameReturnKey = key;
	}

	private async deleteRow(key: string): Promise<void>
	{
		const rows = this.rootNavRows();
		const index = rows.findIndex(row => row.key === key);
		const entries = this.selection.count() > 1 && this.selection.has(key)
			? this.selection.entries()
			: this.rootEntries().filter(e => e.id === key);
		if (entries.length === 0) {
			return;
		}
		if (entries.length > 1) {
			await this.deleteEntries(entries);
		} else if (entries[0].type === 'folder') {
			const folder = this.planManager.folders().find(f => f.id === key);
			if (folder) {
				await this.deleteFolder(folder.id, folder.name);
			}
		} else {
			const plan = this.planManager.findPlan(key);
			if (plan) {
				await this.deletePlan(plan);
			}
		}
		const remaining = this.rootNavRows();
		if (remaining.some(row => row.key === key)) {
			this.focusRow('root', key);
			return;
		}
		const next = remaining[Math.min(index, remaining.length - 1)] ?? null;
		if (next !== null) {
			this.focusRow('root', next.key);
		}
	}

	private openRowMenu(section: 'root' | 'local' | 'shared', key: string, x: number, y: number, row: HTMLElement): void
	{
		let menu: PlannerContextMenu | null = null;
		if (section === 'root') {
			const folder = this.planManager.folders().find(f => f.id === key);
			const plan = folder ? null : this.planManager.findPlan(key);
			if (folder) {
				menu = this.rowMenu(key, new FolderContextMenu(folder.id, folder.name, this));
			} else if (plan) {
				menu = this.rowMenu(key, new PlanContextMenu(plan, this.planNames.displayName(plan), this));
			}
		} else if (section === 'local') {
			const item = this.localTreeItems().find(i => i.id === key);
			if (item && !item.isSubplan) {
				menu = new LocalItemContextMenu(item.id, item.kind, item.name, this);
			}
		} else {
			const share = this.sharedList().find(s => s.share === key || key.startsWith(s.share + ':'));
			if (share) {
				menu = new VisitedShareContextMenu(share, this.visitedShareName(share), this);
			}
		}
		if (menu !== null) {
			this.contextMenu.open(menu, x, y, row);
		}
	}

	public openMoveTo(entries: readonly PlanTreeEntry[], title: string): void
	{
		this.moveRequestSignal.set({entries: [...entries], title});
	}

	public moveSelection(): void
	{
		this.openMoveTo(this.selection.entries(), `Move ${Plural.count(this.selection.count(), 'item')} to…`);
	}

	public closeMoveTo(): void
	{
		this.moveRequestSignal.set(null);
	}

	public async onMoveDestination(folderId: string | null): Promise<void>
	{
		const request = this.moveRequestSignal();
		this.moveRequestSignal.set(null);
		if (request === null) {
			return;
		}
		const moved = await this.mover.moveTo(request.entries, folderId);
		if (moved === 0) {
			return;
		}
		this.selection.clear();
		this.planCreator.reveal(folderId);
		const name = folderId === null ? 'Your plans' : this.planManager.folders().find(f => f.id === folderId)?.name ?? '';
		this.notifications.showSuccess(moved === 1 ? `Moved to "${name}".` : `Moved ${Plural.count(moved, 'item')} to "${name}".`);
	}

	public async deleteEntries(entries: readonly PlanTreeEntry[]): Promise<void>
	{
		const top = this.mover.withoutNested(entries);
		if (top.length === 0) {
			return;
		}
		let plans = 0;
		let subplans = 0;
		let folders = 0;
		top.forEach(entry => {
			if (entry.type === 'folder') {
				const contents = this.planManager.folderContents(entry.id);
				plans += contents.plans;
				subplans += contents.subplans;
				folders += contents.folders + 1;
			} else {
				const plan = this.planManager.findPlan(entry.id);
				const inside = this.planManager.subplansOf(entry.id).length;
				if (plan?.parentPlanId === null) {
					plans++;
				} else {
					subplans++;
				}
				subplans += inside;
			}
		});
		const parts = [
			...(plans + subplans > 0 ? [FolderContentsText.plans({plans, subplans, folders})] : []),
			...(folders > 0 ? [Plural.count(folders, 'folder')] : []),
		];
		const message = `Delete ${parts.join(' and ')}?`;
		if (!await this.confirmDialog.ask({message, confirmLabel: 'Delete', danger: true})) {
			return;
		}
		const deletion = this.planManager.deleteManyUndoable(top);
		this.selection.clear();
		this.offerUndo(deletion, parts.join(' and '), false);
	}

	public shareFolderLimits(folderId: string): void
	{
		this.selection.clear();
		this.planManager.setActiveFolder(folderId);
		this.calculatorTabs.setActiveTab('resources');
		this.folderSettings.show('resources');
		this.layout.setMobileDrawerOpen(false);
		this.layout.focusPanel('calculator');
	}

	public ngAfterViewChecked(): void
	{
		if (this.needsFocus && this.editInputRef) {
			this.editInputRef.nativeElement.focus();
			this.editInputRef.nativeElement.select();
			this.needsFocus = false;
		}
	}

	public toggleCollapse(id: string): void
	{
		this.foldState.toggle(id);
	}

	public toggleRoot(): void
	{
		this.toggleCollapse(PlannerPlansComponent.ROOT_ID);
	}

	public toggleLocal(): void
	{
		this.toggleCollapse(PlannerPlansComponent.LOCAL_ID);
	}

	public toggleShared(): void
	{
		this.toggleCollapse(PlannerPlansComponent.SHARED_ID);
	}

	/** Keys pressed on the header's own buttons are theirs. */
	public onSectionKeydown(event: KeyboardEvent, section: 'root' | 'local' | 'shared'): void
	{
		if (event.target !== event.currentTarget || (event.key !== 'Enter' && event.key !== ' ')) {
			return;
		}
		event.preventDefault();
		this.toggleCollapse(section === 'root' ? PlannerPlansComponent.ROOT_ID : section === 'local' ? PlannerPlansComponent.LOCAL_ID : PlannerPlansComponent.SHARED_ID);
	}

	public openVisitedShare(share: VisitedShare): void
	{
		this.closeMobileDrawer();
		if (this.activeShareId() === share.share) {
			const root = this.activeShare.rootPlan();
			if (root !== null) {
				this.planManager.setActivePlan(root.id);
			}
			return;
		}
		this.navigateToShare(share);
	}

	private navigateToShare(share: VisitedShare): void
	{
		const version = this.versionManager.findById(share.version.id);
		if (version) {
			void this.router.navigate(['/', this.versionManager.urlSlug(version), 'planner', 'shared', share.share]);
		} else {
			// The version left the list since the visit; the public entry point re-adds it.
			void this.router.navigate(['/shared', share.share]);
		}
	}

	public visitedShareName(share: VisitedShare): string
	{
		return share.type === 'plan' ? this.planNames.displayNameOf(share.name) : share.name;
	}

	public visitedShareIconHash(share: VisitedShare): string | null
	{
		if (share.type !== 'plan') {
			return null;
		}
		if (share.share === this.activeShareId()) {
			const plan = this.activeShare.rootPlan();
			if (plan !== null) {
				return this.planIcons.iconHash(plan);
			}
		}
		const className = share.iconClassName !== undefined ? share.iconClassName : this.shareTrees.treeOf(share.share)?.iconClassName ?? null;
		return className === null ? null : this.versionManager.activeVersionData()?.iconForClassName(className) ?? null;
	}

	public sharedTreeItemsOf(shareId: string): SharedTreeItem[]
	{
		return this.sharedTreeItemsByShare().get(shareId) ?? [];
	}

	public shareHasChildren(shareId: string): boolean
	{
		return (this.shareTrees.treeOf(shareId)?.children.length ?? 0) > 0;
	}

	public isSharedRowActive(share: VisitedShare, item: SharedTreeItem): boolean
	{
		return share.share === this.activeShareId() && this.activeShare.hydratedPlanId(item.payloadId) === this.activePlanId();
	}

	public isSharedRowAncestor(share: VisitedShare, item: SharedTreeItem): boolean
	{
		return share.share === this.activeShareId() && this.sharedAncestorPayloadIds().has(item.payloadId);
	}

	public selectSharedTreePlan(share: VisitedShare, item: SharedTreeItem): void
	{
		this.closeMobileDrawer();
		this.activeShare.selectPlan(share.share, item.payloadId);
		if (this.activeShareId() !== share.share) {
			this.navigateToShare(share);
		}
	}

	public onSectionMenu(event: MouseEvent, section: 'root' | 'local' | 'shared'): void
	{
		event.preventDefault();
		event.stopPropagation();
		const foldable = section === 'root' ? this.rootFoldableIds() : section === 'local' ? this.localFoldableIds() : this.sharedFoldableIds();
		const items: ContextMenuItem[] = foldable.length === 0 ? [] : [
			{label: 'Expand all', icon: faSquarePlus, action: () => this.setAllFolds(foldable, true)},
			{label: 'Collapse all', icon: faSquareMinus, action: () => this.setAllFolds(foldable, false)},
		];
		if (section === 'root') {
			items.push(
				{label: 'Import from a file…', icon: faFileImport, hotkey: 'plans.importFile', action: () => this.planFiles.pickFile()},
				{label: 'Export to a file…', icon: faFileExport, action: () => this.exportAll('account'), disabled: this.planCount() === 0},
				{label: 'Import from old Satisfactory Tools', icon: faClockRotateLeft, hotkey: 'plans.importOldTools', action: () => this.openImportDialog()},
			);
		} else if (section === 'local') {
			items.push(
				{label: 'Move all to my plans', icon: faCloudArrowUp, action: () => this.moveAllLocal(), disabled: this.createBlocked()},
				{label: 'Export to a file…', icon: faFileExport, action: () => this.exportAll('local')},
			);
		}
		const title = section === 'root' ? 'Your plans' : section === 'local' ? 'On this device' : 'Shared with you';
		this.contextMenu.open(new PlanSectionContextMenu(title, items), event.clientX, event.clientY);
	}

	public onVisitedShareContextMenu(event: MouseEvent, share: VisitedShare): void
	{
		event.preventDefault();
		event.stopPropagation();
		this.contextMenu.open(new VisitedShareContextMenu(share, this.visitedShareName(share), this), event.clientX, event.clientY);
	}

	public copyShareLink(share: VisitedShare): void
	{
		this.clipboard.copy(this.publicUrls.url(`/shared/${share.share}`))
			.then(() => this.notifications.showSuccess('Share link copied.'))
			.catch(() => this.notifications.show('Could not copy the share link.'));
	}

	public isShareVersionActive(share: VisitedShare): boolean
	{
		return this.activeShare.isShareVersionActive(share.version.id);
	}

	public addShareToMyPlans(share: VisitedShare): void
	{
		this.activeShare.addToMyPlans(share.share);
	}

	public selectLocalItem(item: LocalItem): void
	{
		if (item.kind === 'plan') {
			this.planManager.setActivePlan(item.id);
			this.closeMobileDrawer();
		}
	}

	public onLocalContextMenu(event: MouseEvent, item: LocalItem): void
	{
		event.preventDefault();
		event.stopPropagation();
		this.contextMenu.open(new LocalItemContextMenu(item.id, item.kind, item.name, this), event.clientX, event.clientY);
	}

	public retryLoad(): void
	{
		this.planManager.retryLoad();
	}

	public moveAllLocal(): void
	{
		const moved = this.planManager.moveAllLocalToAccount();
		this.notifications.showSuccess(moved === 1 ? 'Moved 1 plan to your plans.' : `Moved ${moved} plans to your plans.`);
	}

	public addLocalToMyPlans(id: string, kind: 'plan' | 'folder', folderId: string | null = null): void
	{
		this.planManager.moveLocalToAccount(id, kind, folderId);
		this.notifications.showSuccess('Moved to your plans.');
	}

	public removeVisitedShare(share: VisitedShare): void
	{
		const wasOpen = this.activeShareId() === share.share;
		this.visitedShares.remove(share.share);
		if (wasOpen) {
			const version = this.versionManager.activeVersion();
			if (version) {
				void this.router.navigate(['/', this.versionManager.urlSlug(version), 'planner']);
			}
		}
	}

	public selectPlan(plan: Plan): void
	{
		this.planManager.setActivePlan(plan.id);
	}

	/** A second click on the selected folder goes back to the top level, the only way out when there are no plans to pick. */
	public selectFolder(id: string): void
	{
		const open = this.planManager.activeFolderId() !== id;
		this.planManager.setActiveFolder(open ? id : null);
		if (open) {
			this.closeMobileDrawer();
		}
	}

	/** On the phone the drawer covers the plan just opened. Docked layouts ignore it. */
	private closeMobileDrawer(): void
	{
		this.layout.setMobileDrawerOpen(false);
	}

	public onBlankClick(event: MouseEvent): void
	{
		const target = event.target as HTMLElement;
		if (target === event.currentTarget || target.classList.contains('tree-empty')) {
			this.planManager.setActiveFolder(null);
		}
	}

	public currentFolderId(): string | null
	{
		return this.planCreator.currentFolderId();
	}

	public startCreateFolder(parentId: string | null): void
	{
		if (this.createBlocked()) {
			return;
		}
		this.planCreator.reveal(parentId);
		this.editValue = '';
		this.editStateSignal.set({mode: 'new-folder', targetId: null, parentId});
		this.needsFocus = true;
	}

	public startCreatePlan(parentId: string | null): void
	{
		if (this.createBlocked()) {
			return;
		}
		this.planCreator.createPlan(parentId);
	}

	public cloneFolder(id: string): void
	{
		const clone = this.planManager.cloneFolder(id);
		if (clone) {
			this.planManager.setActiveFolder(clone.id);
		}
	}

	public clonePlan(plan: Plan, displayName: string): void
	{
		const clone = this.planManager.clonePlan(plan.id, displayName);
		if (clone) {
			this.planManager.setActivePlan(clone.id);
		}
	}

	public startRenameFolder(id: string, currentName: string): void
	{
		this.editValue = currentName;
		this.editStateSignal.set({mode: 'rename-folder', targetId: id, parentId: null});
		this.needsFocus = true;
	}

	public startRenamePlan(id: string, currentName: string): void
	{
		this.editValue = currentName;
		this.editStateSignal.set({mode: 'rename-plan', targetId: id, parentId: null});
		this.needsFocus = true;
	}

	public commitEdit(): void
	{
		const state = this.editState();
		if (!state) return;
		const value = this.editValue.trim();

		// A cleared plan name goes back to the generated one.
		if (!value && state.mode === 'rename-plan' && state.targetId) {
			this.planManager.renamePlan(state.targetId, '');
		}

		if (value) {
			switch (state.mode) {
				case 'new-folder': {
					const folder = this.planManager.createFolder(value, state.parentId);
					this.planManager.setActiveFolder(folder.id);
					break;
				}
				case 'new-plan': {
					const plan = this.planManager.createPlan(value, state.parentId);
					this.planManager.setActivePlan(plan.id);
					break;
				}
				case 'rename-folder':
					if (state.targetId) this.planManager.renameFolder(state.targetId, value);
					break;
				case 'rename-plan':
					if (state.targetId) this.planManager.renamePlan(state.targetId, value);
					break;
			}
		}

		this.cancelEdit();
	}

	public cancelEdit(): void
	{
		this.editStateSignal.set(null);
		this.editValue = '';
	}

	public onEditKeydown(event: KeyboardEvent): void
	{
		if (event.key !== 'Enter' && event.key !== 'Escape') {
			return;
		}
		event.preventDefault();
		event.stopPropagation();
		const returnKey = this.renameReturnKey;
		this.renameReturnKey = null;
		if (event.key === 'Enter') {
			this.commitEdit();
		} else {
			this.cancelEdit();
		}
		if (returnKey !== null) {
			this.focusRow('root', returnKey);
		}
	}

	public async deleteFolder(id: string, name: string, quick = false): Promise<void>
	{
		const contents = this.planManager.folderContents(id);
		const parts = [
			...(FolderContentsText.isEmpty(contents) ? [] : [FolderContentsText.plans(contents)]),
			...(contents.folders > 0 ? [Plural.count(contents.folders, 'subfolder')] : []),
		];
		// Ctrl+Del skips the question only for an empty folder: Undo is there, but a whole tree is easy to lose track of.
		if (!quick || parts.length > 0) {
			const message = parts.length > 0 ? `Delete folder "${name}" with ${parts.join(' and ')}?` : `Delete folder "${name}"?`;
			if (!await this.confirmDialog.ask({message, confirmLabel: 'Delete', danger: true})) return;
		}
		this.offerUndo(this.planManager.deleteUndoable(id, 'folder'), name);
	}

	public async deletePlan(plan: Plan, quick = false): Promise<void>
	{
		const name = this.planNames.displayName(plan);
		if (!quick) {
			const subplans = this.planManager.subplansOf(plan.id).length;
			const message = plan.parentPlanId !== null
				? `Delete subplan "${name}"? Its node is also removed from the parent plan.`
				: subplans > 0 ? `Delete plan "${name}" and its ${Plural.count(subplans, 'subplan')}?` : `Delete plan "${name}"?`;
			if (!await this.confirmDialog.ask({message, confirmLabel: 'Delete', danger: true})) return;
		}
		this.offerUndo(this.planManager.deleteUndoable(plan.id, 'plan'), name);
	}

	private offerUndo(deletion: PlanDeletion | null, name: string, quoted = true): void
	{
		if (deletion === null) return;
		this.notifications.showWithAction(quoted ? `Deleted "${name}"` : `Deleted ${name}`, {label: 'Undo', run: () => this.planManager.restoreDeletion(deletion)});
	}

}
