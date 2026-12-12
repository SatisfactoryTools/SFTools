import {Component, ElementRef, HostListener, OnDestroy, Signal, ViewChild, computed, effect, signal, ChangeDetectionStrategy, untracked} from '@angular/core';
import {PanelLayoutService} from '@src/Components/Planner/Panel/PanelLayoutService';
import {DatePipe, NgTemplateOutlet} from '@angular/common';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {BsDropdownModule} from 'ngx-bootstrap/dropdown';
import {AppTooltipDirective} from '@src/Components/Common/AppTooltipDirective';
import {ReadOnlyPlanBannerComponent} from '@src/Components/Planner/Panels/Calculator/ReadOnlyPlanBannerComponent';
import {InfoNoteComponent} from '@src/Components/Common/InfoNoteComponent';
import {CalculatorTabsMode} from '@src/Components/Planner/Panels/Calculator/CalculatorTabsMode';
import {CalculatorTabMeasure} from '@src/Components/Planner/Panels/Calculator/CalculatorTabMeasure';
import {CalculatorTabBadge} from '@src/Components/Planner/Panels/Calculator/CalculatorTabBadge';
import {faClone, faCopy, faEllipsis, faFileExport, faFileImport, faLink, faPlay, faRotate, faRotateLeft, faShareNodes, faSliders, faXmark} from '@fortawesome/free-solid-svg-icons';
import {CalculationModeOption} from '@src/Components/Planner/Panels/Calculator/CalculationModeOption';
import {CalculationModeOptions} from '@src/Components/Planner/Panels/Calculator/CalculationModeOptions';
import {HelpButtonComponent} from '@src/Components/Help/HelpButtonComponent';
import {HelpTopicId} from '@src/Model/Help/HelpTopicId';
import {CalculatorTab} from '@src/Components/Planner/Panels/Calculator/CalculatorTab';
import {CalculatorTabBadgeResolver} from '@src/Components/Planner/Panels/Calculator/CalculatorTabBadgeResolver';
import {CalculatorTabStateService} from '@src/Components/Planner/Panels/Calculator/CalculatorTabStateService';
import {FolderHeaderComponent} from '@src/Components/Planner/Panels/Calculator/Folder/FolderHeaderComponent';
import {FolderSettingsActions} from '@src/Components/Planner/Panels/Calculator/Folder/FolderSettingsActions';
import {FolderSettingsDisclosure} from '@src/Components/Planner/Panels/Calculator/Folder/FolderSettingsDisclosure';
import {CalculatorTabDefinition} from '@src/Components/Planner/Panels/Calculator/CalculatorTabDefinition';
import {CalculatorTabDefinitions} from '@src/Components/Planner/Panels/Calculator/CalculatorTabDefinitions';
import {LoadFromSaveDialogComponent} from '@src/Components/Planner/Panels/Calculator/LoadFromSaveDialogComponent';
import {CalculatorByproductsTabComponent} from '@src/Components/Planner/Panels/Calculator/Tabs/Byproducts/CalculatorByproductsTabComponent';
import {CalculatorOptimisationTabComponent} from '@src/Components/Planner/Panels/Calculator/Tabs/Optimisation/CalculatorOptimisationTabComponent';
import {CalculatorOverclockingTabComponent} from '@src/Components/Planner/Panels/Calculator/Tabs/Overclocking/CalculatorOverclockingTabComponent';
import {CalculatorPowerTabComponent} from '@src/Components/Planner/Panels/Calculator/Tabs/Power/CalculatorPowerTabComponent';
import {CalculatorInputTabComponent} from '@src/Components/Planner/Panels/Calculator/Tabs/Input/CalculatorInputTabComponent';
import {CalculatorMachinesTabComponent} from '@src/Components/Planner/Panels/Calculator/Tabs/Machines/CalculatorMachinesTabComponent';
import {CalculatorProductionTabComponent} from '@src/Components/Planner/Panels/Calculator/Tabs/Production/CalculatorProductionTabComponent';
import {CalculatorRecipesTabComponent} from '@src/Components/Planner/Panels/Calculator/Tabs/Recipes/CalculatorRecipesTabComponent';
import {CalculatorResourcesTabComponent} from '@src/Components/Planner/Panels/Calculator/Tabs/Resources/CalculatorResourcesTabComponent';
import {CalculatorSinkTabComponent} from '@src/Components/Planner/Panels/Calculator/Tabs/Sink/CalculatorSinkTabComponent';
import {CalculatorSloopsTabComponent} from '@src/Components/Planner/Panels/Calculator/Tabs/Sloops/CalculatorSloopsTabComponent';
import {PlannerActionsService} from '@src/Components/Planner/PlannerActionsService';
import {HotkeyService} from '@src/Model/Hotkeys/HotkeyService';
import {NotificationService} from '@src/Model/NotificationService';
import {CalculationMode} from '@src/Model/Planner/CalculationMode';
import {Folder} from '@src/Model/Planner/Folder';
import {FolderGroupMode} from '@src/Model/Planner/FolderGroupMode';
import {Plan} from '@src/Model/Planner/Plan';
import {VersionManager} from '@src/Model/Data/VersionManager';
import {PlanManager} from '@src/Model/Planner/PlanManager';
import {SettingsManager} from '@src/Model/Settings/SettingsManager';
import {PlanNameResolver} from '@src/Model/Planner/PlanNameResolver';
import {PlanSettings} from '@src/Model/Planner/PlanSettings';
import {SettingsGroup} from '@src/Model/Planner/SettingsGroup';
import {SettingsGroups} from '@src/Model/Planner/SettingsGroups';
import {ShareDialogService} from '@src/Components/Planner/Share/ShareDialogService';
import {ActiveShareManager} from '@src/Model/Shares/ActiveShareManager';
import {ActivePlanLinkManager} from '@src/Model/PlanLinks/ActivePlanLinkManager';
import {AppPlatform} from '@src/Model/Desktop/AppPlatform';
import {CalculatorQuickStartComponent} from '@src/Components/Planner/Panels/Calculator/CalculatorQuickStartComponent';
import {ConfirmDialogService} from '@src/Components/Common/ConfirmDialogService';
import {CalculationStateBannerComponent} from '@src/Components/Planner/Failure/CalculationStateBannerComponent';
import {RearrangeButtonComponent} from '@src/Components/Planner/Rearrange/RearrangeButtonComponent';
import {ProgressDialogRequests} from '@src/Components/Planner/Panels/Calculator/ProgressDialogRequests';
import {CalculatorTabUsageResolver} from '@src/Components/Planner/Panels/Calculator/CalculatorTabUsageResolver';
import {PlanFileDialogService} from '@src/Model/PlanFiles/PlanFileDialogService';
import {BulkResetKind} from '@src/Model/Planner/BulkReset/BulkResetKind';
import {PlanBulkResetter} from '@src/Model/Planner/BulkReset/PlanBulkResetter';
import {PlanSerializer} from '@src/Model/Planner/PlanSerializer';
import {Graph} from '@src/Model/Planner/Graph/Graph';

@Component({
	selector: 'planner-calculator',
	templateUrl: './CalculatorComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [
		CalculationStateBannerComponent,
		FolderHeaderComponent,
		CalculatorQuickStartComponent,
		BsDropdownModule,
		DatePipe,
		NgTemplateOutlet,
		HelpButtonComponent,
		CalculatorByproductsTabComponent,
		CalculatorInputTabComponent,
		CalculatorMachinesTabComponent,
		CalculatorOptimisationTabComponent,
		CalculatorOverclockingTabComponent,
		CalculatorPowerTabComponent,
		CalculatorProductionTabComponent,
		CalculatorRecipesTabComponent,
		CalculatorResourcesTabComponent,
		CalculatorSinkTabComponent,
		CalculatorSloopsTabComponent,
		FaIconComponent,
		InfoNoteComponent,
		LoadFromSaveDialogComponent,
		AppTooltipDirective,
		ReadOnlyPlanBannerComponent,
		RearrangeButtonComponent,
	],
	styles: [`
		.req-controls {
			display: flex;
			flex-wrap: wrap;
			align-items: center;
			gap: 8px;
			padding: 8px 10px 0;
		}
		.req-controls .btn {
			white-space: nowrap;
		}
		@container panel (max-width: 560px) {
			.load-save-label {
				display: none;
			}
		}
		/* Sticky: the tabs stay in reach while a long tab scrolls under them. */
		.calc-tabs-wrap {
			position: sticky;
			top: 0;
			z-index: 5;
			background: #213040;
			padding: 8px 10px 0;
		}
		/* Natural-width copies of the strip, measured to pick the mode. */
		.calc-tabs.tab-measure {
			position: absolute;
			top: -9999px;
			left: 0;
			flex-wrap: nowrap;
			width: max-content;
			visibility: hidden;
			pointer-events: none;
		}
		/* Blue like the rail Share, as an outline so it doesn't compete with Calculate. */
		.btn-share-outline {
			--bs-btn-color: #6aaef0;
			--bs-btn-border-color: #6aaef0;
			--bs-btn-hover-color: #fff;
			--bs-btn-hover-bg: #2f6fb8;
			--bs-btn-hover-border-color: #6aaef0;
			--bs-btn-active-color: #fff;
			--bs-btn-active-bg: #2f6fb8;
			--bs-btn-active-border-color: #6aaef0;
			--bs-btn-disabled-color: #6aaef0;
			--bs-btn-disabled-border-color: #6aaef0;
			--bs-btn-focus-shadow-rgb: 106, 174, 240;
		}
		/* The open tab from More and the More button read as one split control. */
		.calc-tabs .more-split {
			margin-left: -2px;
		}
		.calc-tabs .more-split .nav-link,
		.calc-tabs .more-split-toggle {
			padding-left: 8px;
			padding-right: 8px;
			border-left: 1px solid #6a7d91;
		}
		.calc-tabs .more-open .nav-link.active {
			border-right-color: transparent;
		}
		.tab-badge {
			font-size: 0.7em;
			font-weight: 600;
			padding: 0.2em 0.45em;
			background: rgba(255, 255, 255, 0.14);
			color: #dfe6ee;
		}
		.nav-link.active .tab-badge,
		.panel-tab-select .tab-badge {
			background: rgba(var(--bs-primary-rgb), 0.35);
			color: #fff;
		}
		.source-line {
			display: flex;
			flex-wrap: wrap;
			align-items: baseline;
			column-gap: 6px;
			padding: 6px 12px 0;
			font-size: 0.875rem;
			color: var(--bs-secondary-color);
		}
		.source-line strong {
			color: var(--bs-body-color);
			font-weight: 600;
		}
		.source-action {
			font-size: inherit;
			vertical-align: baseline;
		}
		.tab-badge.from-elsewhere {
			position: relative;
		}
		.tab-badge.from-elsewhere::after {
			content: '';
			position: absolute;
			top: -3px;
			right: -3px;
			width: 7px;
			height: 7px;
			border-radius: 50%;
			background: var(--bs-info);
			box-shadow: 0 0 0 1.5px var(--bs-body-bg);
		}
		.tab-badge.from-elsewhere.empty {
			width: 7px;
			height: 7px;
			padding: 0;
			background: transparent;
		}
		.tab-badge.from-elsewhere.empty::after {
			top: 0;
			right: 0;
		}
		.calc-tabs-wrap.menu {
			margin-top: 6px;
			padding-top: 8px;
			border-top: 1px solid rgba(255, 255, 255, 0.08);
		}
	`],
})
export class CalculatorComponent implements OnDestroy
{

	/** "Fit to width" moves tabs under More only while this many stay in the main row. */
	private static readonly MIN_MAIN_TABS = 3;
	private static nextId = 0;

	private readonly idPrefix = `calc-tabs-${CalculatorComponent.nextId++}`;
	public readonly tabPanelId = `${this.idPrefix}-panel`;
	public readonly moreTabElementId = `${this.idPrefix}-more`;

	private tabsResizeObserver: ResizeObserver | null = null;
	private tabsWrapElement: HTMLElement | null = null;
	private measuresElement: HTMLElement | null = null;
	private readonly tabsModeSignal = signal<CalculatorTabsMode>('full');
	public readonly tabsMode: Signal<CalculatorTabsMode> = this.tabsModeSignal.asReadonly();
	/** How many of the last main-row tabs "Fit to width" has moved under More. */
	private readonly overflowSignal = signal(0);
	private readonly countsShownSignal = signal(true);
	public readonly countsShown: Signal<boolean> = this.countsShownSignal.asReadonly();

	public readonly measureLooks: readonly CalculatorTabMeasure[] = [
		{id: 'full', label: true, counts: true, active: false, icons: false},
		{id: 'full-active', label: true, counts: true, active: true, icons: false},
		{id: 'bare', label: true, counts: false, active: false, icons: false},
		{id: 'bare-active', label: true, counts: false, active: true, icons: false},
		{id: 'icons', label: false, counts: true, active: false, icons: true},
		{id: 'icons-active', label: true, counts: true, active: true, icons: true},
		{id: 'icons-bare', label: false, counts: false, active: false, icons: true},
		{id: 'icons-bare-active', label: true, counts: false, active: true, icons: true},
	];

	public readonly faCopy = faCopy;
	public readonly faFileImport = faFileImport;
	public readonly faLink = faLink;
	public readonly faSliders = faSliders;
	public readonly faClone = faClone;
	public readonly faFileExport = faFileExport;
	public readonly faPlay = faPlay;
	public readonly faRotateLeft = faRotateLeft;
	public readonly faRotate = faRotate;
	public readonly faShareNodes = faShareNodes;
	public readonly faXmark = faXmark;
	public readonly faEllipsis = faEllipsis;

	public readonly activeTab: Signal<CalculatorTab>;

	public readonly badges: Signal<ReadonlyMap<CalculatorTab, CalculatorTabBadge | null>>;

	private static readonly FOLDER_TABS: readonly CalculatorTabDefinition[] = CalculatorTabDefinitions.ALL
		.filter(tab => !CalculatorTabStateService.PLAN_ONLY.includes(tab.id));

	public readonly modeHints = FolderSettingsActions.MODE_HINTS;

	public get tabs(): readonly CalculatorTabDefinition[]
	{
		return this.planManager.activeFolder() !== null ? CalculatorComponent.FOLDER_TABS : CalculatorTabDefinitions.ALL;
	}

	public readonly mainTabs: Signal<readonly CalculatorTabDefinition[]>;

	public readonly moreTabs: Signal<readonly CalculatorTabDefinition[]>;

	/** The split the user chose (plus tabs the plan uses), before "Fit to width" moves any. */
	private readonly chosenMainTabs: Signal<readonly CalculatorTabDefinition[]>;

	private readonly chosenMoreTabs: Signal<readonly CalculatorTabDefinition[]>;

	public readonly moreTabActive: Signal<boolean>;

	public readonly modeOptions: readonly CalculationModeOption[] = CalculationModeOptions.ALL;

	public readonly activePlan: Signal<Plan | null>;
	public readonly activePlanLocal: Signal<boolean>;
	public readonly activeFolder: Signal<Folder | null>;
	public readonly mode: Signal<CalculationMode>;
	public readonly graphDirty: Signal<boolean>;
	public readonly automaticIdle: Signal<boolean>;
	public readonly buttonLabel: Signal<string>;
	public readonly calculateHint: Signal<string>;
	public readonly hasGraph: Signal<boolean>;

	public readonly folderHasCustomSettings: Signal<boolean>;

	/** What a folder without its own settings uses. */
	public readonly parentLabel: Signal<string>;

	public readonly modeLabel: Signal<string>;

	public readonly fixedFolder: Signal<Folder | null>;

	public readonly fixedGroups: Signal<readonly SettingsGroup[]>;

	public readonly allGroupsFixed: Signal<boolean>;

	/** The open plan's parent, when it is a subplan the user can edit. */
	public readonly parentPlan: Signal<Plan | null>;

	/** Groups the open subplan takes from its parent; groups fixed by a folder are the folder's instead. */
	public readonly parentGroups: Signal<readonly SettingsGroup[]>;

	public readonly customSettingsBlocker: Signal<string | null>;

	public readonly fixGroupsBlocker: Signal<string | null>;

	/** The plan or folder the progress dialog applies to; null closes it. */
	public readonly progressTargetName: Signal<string | null>;

	/** Where "Copy settings from" copies from: the parent plan, or the nearest folder above with its own settings. */
	public readonly copySource: Signal<{label: string; settings: PlanSettings} | null>;

	/** Plan-wide resets with how many nodes each would touch; only those that would change something. */
	public readonly resetItems: Signal<{kind: BulkResetKind; label: string}[]>;

	public constructor(
		private readonly confirmDialog: ConfirmDialogService,
		private readonly planManager: PlanManager,
		public readonly planNames: PlanNameResolver,
		protected readonly platform: AppPlatform,
		private readonly notifications: NotificationService,
		public readonly actions: PlannerActionsService,
		public readonly hotkeys: HotkeyService,
		public readonly activeShare: ActiveShareManager,
		public readonly shareDialog: ShareDialogService,
		public readonly planLink: ActivePlanLinkManager,
		private readonly tabState: CalculatorTabStateService,
		private readonly badgeResolver: CalculatorTabBadgeResolver,
		private readonly versionManager: VersionManager,
		private readonly settingsManager: SettingsManager,
		public readonly progressRequests: ProgressDialogRequests,
		private readonly usage: CalculatorTabUsageResolver,
		private readonly planFiles: PlanFileDialogService,
		private readonly serializer: PlanSerializer,
		private readonly bulkResetter: PlanBulkResetter,
		public readonly panelLayout: PanelLayoutService,
		private readonly folderActions: FolderSettingsActions,
		private readonly folderSettings: FolderSettingsDisclosure,
	)
	{
		this.activeTab = tabState.activeTab;
		// Reading the preference here re-runs updateTabsMode on a change even when nothing resized.
		// A tab under More that the plan uses shows in the main row while it does; the stored list never changes.
		this.chosenMoreTabs = computed(() => {
			const planner = this.settingsManager.planner();
			if (!planner.groupTabs) {
				return [];
			}
			const plan = this.planManager.activePlan();
			const settings = this.planManager.activeSettings();
			const data = this.versionManager.activeVersionData();
			return this.tabs.filter(tab => planner.moreTabs.includes(tab.id) && !this.usage.inUse(tab.id, plan, settings, data));
		});
		this.chosenMainTabs = computed(() => this.tabs.filter(tab => !this.chosenMoreTabs().includes(tab)));
		this.mainTabs = computed(() => {
			const main = this.chosenMainTabs();
			return main.slice(0, main.length - this.overflowSignal());
		});
		this.moreTabs = computed(() => this.tabs.filter(tab => !this.mainTabs().includes(tab)));
		this.moreTabActive = computed(() => this.moreTabs().some(tab => tab.id === this.activeTab()));
		effect(() => {
			this.settingsManager.planner().tabLabels;
			this.chosenMoreTabs();
			untracked(() => this.updateTabsMode());
		});
		this.badges = computed(() => {
			const badges = new Map<CalculatorTab, CalculatorTabBadge | null>();
			if (!this.settingsManager.planner().tabBadges) {
				return badges;
			}
			const plan = this.planManager.activePlan();
			const settings = this.planManager.activeSettings();
			const data = this.versionManager.activeVersionData();
			this.tabs.forEach(tab => badges.set(tab.id, this.badgeResolver.badge(tab.id, plan, settings, data)));
			return badges;
		});
		this.fixedFolder = computed(() => {
			const plan = planManager.activePlan();
			return plan && !planManager.activePlanReadOnly() ? planManager.fixedFolderOf(plan) : null;
		});
		this.fixedGroups = computed(() => this.fixedFolder()?.fixedGroups ?? []);
		this.allGroupsFixed = computed(() => SettingsGroups.all.every(group => this.fixedGroups().includes(group)));
		this.parentPlan = computed(() => {
			const plan = planManager.activePlan();
			return plan?.parentPlanId && !planManager.activePlanReadOnly() ? planManager.findPlan(plan.parentPlanId) : null;
		});
		this.parentGroups = computed(() => {
			const plan = planManager.activePlan();
			return plan && this.parentPlan() !== null
				? SettingsGroups.parentGroupsOf(plan).filter(group => !this.fixedGroups().includes(group))
				: [];
		});
		this.customSettingsBlocker = computed(() => {
			const folder = planManager.activeFolder();
			return folder ? planManager.customSettingsBlocker(folder.id) : null;
		});
		this.fixGroupsBlocker = computed(() => {
			const folder = planManager.activeFolder();
			return folder ? planManager.fixGroupsBlocker(folder.id) : null;
		});

		this.activePlan = planManager.activePlan;
		this.activePlanLocal = planManager.activePlanLocal;
		this.activeFolder = planManager.activeFolder;
		this.graphDirty = planManager.activePlanGraphDirty;
		// Plans saved before calculation modes existed have no mode - treat them as automatic.
		this.mode = computed(() => this.planManager.activeSettings()?.calculationMode ?? 'automatic');
		this.automaticIdle = computed(() => this.mode() === 'automatic' && !this.graphDirty() && !this.actions.isCalculating());
		this.modeLabel = computed(() =>
			this.modeOptions.find(option => option.mode === this.mode())?.label ?? 'Automatic');
		this.buttonLabel = computed(() => {
			switch (this.mode()) {
				case 'manual-fresh': return 'Calculate';
				case 'manual-upgrade': return 'Calculate (merge)';
				case 'manual-append': return 'Calculate (add)';
				default: return this.graphDirty() ? 'Back to automatic' : 'Automatic';
			}
		});
		this.hasGraph = computed(() => (this.activePlan()?.graph?.nodes.length ?? 0) > 0);
		this.calculateHint = computed(() => this.graphDirty()
			? 'Build the graph again. Only locked nodes keep your hand edits.'
			: this.modeOptions.find(option => option.mode === this.mode())?.description ?? '');
		this.folderHasCustomSettings = computed(() => (this.activeFolder()?.settings ?? null) !== null);
		this.progressTargetName = computed(() => {
			const plan = this.activePlan();
			if (plan) {
				return this.planNames.displayName(plan);
			}
			return this.activeFolder()?.name ?? null;
		});
		this.copySource = computed(() => {
			const plan = this.activePlan();
			if (plan?.parentPlanId) {
				const parent = this.planManager.plans().find(p => p.id === plan.parentPlanId);
				return parent ? {label: `"${this.planNames.displayName(parent)}"`, settings: parent.settings} : null;
			}
			let folderId = plan ? plan.folderId : this.activeFolder()?.parentId ?? null;
			const seen = new Set<string>();
			while (folderId !== null && !seen.has(folderId)) {
				seen.add(folderId);
				const folder = this.planManager.folders().find(f => f.id === folderId);
				if (!folder) {
					break;
				}
				if (folder.settings) {
					return {label: `folder "${folder.name}"`, settings: folder.settings};
				}
				folderId = folder.parentId;
			}
			return null;
		});
		this.resetItems = computed(() => {
			const plan = this.planManager.activePlan();
			if (plan === null || plan.graph === null || plan.graph.nodes.length === 0 || this.planManager.activePlanReadOnly()
				|| plan.metadata.calculationFailure !== undefined) {
				return [];
			}
			let graph: Graph;
			try {
				graph = this.serializer.reviveGraph(plan.graph);
			} catch {
				return [];
			}
			const counts = this.bulkResetter.counts(graph, plan.settings);
			return (Object.keys(PlanBulkResetter.LABELS) as BulkResetKind[])
				.filter(kind => counts[kind] > 0)
				.map(kind => ({kind, label: `${PlanBulkResetter.LABELS[kind]} (${counts[kind]})`}));
		});
		this.parentLabel = computed(() => {
			const folderId = this.activeFolder()?.parentId ?? null;
			const folder = this.planManager.folders().find(f => f.id === folderId);
			return folder ? `the settings of "${folder.name}"` : 'your defaults';
		});
	}

	/** The strip exists only while a plan or folder is selected, so the observers re-attach as the elements come and go. */
	@ViewChild('tabsWrap')
	private set tabsWrap(element: ElementRef<HTMLElement> | undefined)
	{
		this.tabsWrapElement = element?.nativeElement ?? null;
		this.observeTabs();
	}

	@ViewChild('measureBox')
	private set measuresRef(element: ElementRef<HTMLElement> | undefined)
	{
		this.measuresElement = element?.nativeElement ?? null;
		this.observeTabs();
	}

	public ngOnDestroy(): void
	{
		this.tabsResizeObserver?.disconnect();
	}

	/** On a phone the keyboard takes half the screen, so the toolbar steps aside while a field is being typed in. */
	public readonly planFailed = computed(() => this.planManager.activePlanFailure() !== null);

	public readonly toolbarFolded = computed(() => this.panelLayout.isMobile() && this.typingSignal());

	private readonly typingSignal = signal(false);

	@HostListener('focusin', ['$event'])
	public onFocusIn(event: FocusEvent): void
	{
		this.typingSignal.set(CalculatorComponent.isTextField(event.target));
	}

	@HostListener('focusout')
	public onFocusOut(): void
	{
		this.typingSignal.set(false);
	}

	private static isTextField(target: EventTarget | null): boolean
	{
		if (target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) {
			return true;
		}
		return target instanceof HTMLInputElement && !['checkbox', 'radio', 'button', 'submit', 'range', 'color', 'file'].includes(target.type);
	}

	private observeTabs(): void
	{
		this.tabsResizeObserver?.disconnect();
		this.tabsResizeObserver = null;
		const wrap = this.tabsWrapElement;
		const measures = this.measuresElement;
		if (wrap === null || measures === null || typeof ResizeObserver === 'undefined') {
			return;
		}
		// Firefox has fired this while a computed was mid-evaluation, where the signal write throws NG0600.
		this.tabsResizeObserver = new ResizeObserver(() => untracked(() => this.updateTabsMode()));
		this.tabsResizeObserver.observe(wrap);
		Array.from(measures.children).forEach(element => this.tabsResizeObserver?.observe(element));
		this.updateTabsMode();
	}

	/**
	 * "Fit to width" gives things up in this order: the last tabs of the main row move under More (while three stay),
	 * then the counts go, then the labels. The other choices keep their look until not even the icons fit.
	 */
	private updateTabsMode(): void
	{
		const wrap = this.tabsWrapElement;
		const measures = this.measuresElement;
		if (wrap === null || measures === null) {
			return;
		}
		// A couple of pixels of slack keep sub-pixel rounding from wrapping the last tab.
		const style = getComputedStyle(wrap);
		const available = wrap.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) - 2;
		const fits = (plain: string, active: string, overflow: number) => this.stripWidth(measures, plain, active, overflow) <= available;
		const preference = this.settingsManager.planner().tabLabels;
		const maxOverflow = preference === 'auto' ? Math.max(0, this.chosenMainTabs().length - CalculatorComponent.MIN_MAIN_TABS) : 0;
		const apply = (mode: CalculatorTabsMode, overflow: number, counts: boolean) => {
			this.tabsModeSignal.set(mode);
			this.overflowSignal.set(overflow);
			this.countsShownSignal.set(counts);
		};
		if (preference !== 'auto') {
			if (!fits('icons', 'icons-active', 0)) {
				apply('menu', 0, true);
			} else {
				apply(preference === 'labels' ? 'full' : 'icons', 0, true);
			}
			return;
		}
		for (let overflow = 0; overflow <= maxOverflow; overflow++) {
			if (fits('full', 'full-active', overflow)) {
				apply('full', overflow, true);
				return;
			}
		}
		if (fits('bare', 'bare-active', maxOverflow)) {
			apply('full', maxOverflow, false);
			return;
		}
		for (let overflow = 0; overflow <= maxOverflow; overflow++) {
			if (fits('icons-bare', 'icons-bare-active', overflow)) {
				apply('icons', overflow, false);
				return;
			}
		}
		apply('menu', 0, true);
	}

	/** Width of the strip with `overflow` tabs moved under More, with its widest tab open, so the look changes at one width whichever tab is open. */
	private stripWidth(measures: HTMLElement, plainId: string, activeId: string, overflow: number): number
	{
		const plain = this.measuredWidths(measures, plainId);
		const active = this.measuredWidths(measures, activeId);
		const main = this.chosenMainTabs();
		const shown = main.slice(0, main.length - overflow);
		const underMore = this.tabs.filter(tab => !shown.includes(tab));
		const moreWidth = underMore.length > 0 ? plain.get('more') ?? 0 : 0;
		const width = shown.reduce((sum, tab) => sum + (plain.get(tab.id) ?? 0), moreWidth);
		const growth = [
			...shown.map(tab => (active.get(tab.id) ?? 0) - (plain.get(tab.id) ?? 0)),
			...underMore.map(tab => (active.get('more:' + tab.id) ?? 0) - moreWidth),
		];
		return width + Math.max(0, ...growth);
	}

	private measuredWidths(measures: HTMLElement, id: string): Map<string, number>
	{
		const widths = new Map<string, number>();
		measures.querySelectorAll<HTMLElement>(`[data-measure="${id}"] > [data-tab]`)
			.forEach(item => widths.set(item.dataset['tab'] ?? '', item.getBoundingClientRect().width));
		return widths;
	}

	public activeTabHelpTopic(): HelpTopicId
	{
		return this.activeTabDefinition.helpTopic;
	}

	public get activeTabDefinition(): CalculatorTabDefinition
	{
		return this.tabs.find(tab => tab.id === this.activeTab()) ?? this.tabs[0];
	}

	public setTab(tab: CalculatorTab): void
	{
		this.tabState.setActiveTab(tab);
	}

	public tabElementId(tab: CalculatorTab): string
	{
		return `${this.idPrefix}-${tab}`;
	}

	public get tabPanelLabelledBy(): string | null
	{
		if (this.tabsMode() === 'menu') {
			return null;
		}
		return this.moreTabActive() ? this.moreTabElementId : this.tabElementId(this.activeTab());
	}

	public onTabKeydown(event: KeyboardEvent): void
	{
		const tabs = this.mainTabs();
		if (tabs.length === 0 || !(event.target instanceof HTMLElement) || event.target.getAttribute('role') !== 'tab') {
			return;
		}
		const index = tabs.findIndex(tab => tab.id === this.activeTab());
		let next: number;
		switch (event.key) {
			case 'ArrowRight':
				next = index < 0 ? 0 : (index + 1) % tabs.length;
				break;
			case 'ArrowLeft':
				next = index < 0 ? tabs.length - 1 : (index - 1 + tabs.length) % tabs.length;
				break;
			case 'Home':
				next = 0;
				break;
			case 'End':
				next = tabs.length - 1;
				break;
			default:
				return;
		}
		event.preventDefault();
		this.setTab(tabs[next].id);
		document.getElementById(this.tabElementId(tabs[next].id))?.focus();
	}

	public addLocalPlanToMyPlans(plan: Plan): void
	{
		this.planManager.moveLocalToAccount(plan.id, 'plan');
		this.notifications.showSuccess('Moved to your plans.');
	}

	public addShareToMyPlans(): void
	{
		const share = this.activeShare.payload();
		if (share !== null) {
			this.activeShare.addToMyPlans(share.share);
		}
	}

	public setMode(mode: CalculationMode): void
	{
		this.planManager.patchActiveSettings({calculationMode: mode});
	}

	public calculate(): void
	{
		const plan = this.activePlan();
		if (!plan) return;
		// No confirmation: the note and tooltip explain the rebuild, and undo restores the graph.
		// The dirty flag is cleared by the solve completing, so a failed or cancelled solve stays paused.
		this.actions.requestCalculate();
	}

	public cancel(): void
	{
		this.actions.requestCancel();
	}

	public async resetSettings(): Promise<void>
	{
		if (!await this.confirmDialog.ask({message: 'Set all settings back to your defaults?', confirmLabel: 'Reset', danger: true})) {
			return;
		}
		this.planManager.updateActiveSettings(this.planManager.defaultSettings());
	}

	public async copySettings(): Promise<void>
	{
		const source = this.copySource();
		if (source === null || !await this.confirmDialog.ask({message: `Replace all settings with a copy of the settings of ${source.label}?`, confirmLabel: 'Replace'})) {
			return;
		}
		this.planManager.updateActiveSettings(this.planManager.cloneSettings(source.settings));
	}

	public exportPlan(): void
	{
		const plan = this.activePlan();
		if (plan) {
			this.planFiles.openExport({source: 'account', target: {type: 'plan', id: plan.id}});
		}
	}

	public clonePlan(): void
	{
		const plan = this.activePlan();
		if (!plan) {
			return;
		}
		const clone = this.planManager.clonePlan(plan.id, this.planNames.displayName(plan));
		if (clone) {
			this.planManager.setActivePlan(clone.id);
		}
	}

	public bulkReset(kind: BulkResetKind): void
	{
		this.actions.requestBulkReset(kind);
	}

	public enableFolderSettings(): void
	{
		const folder = this.activeFolder();
		if (folder) {
			this.planManager.enableFolderSettings(folder.id);
		}
	}

	public async disableFolderSettings(): Promise<void>
	{
		const folder = this.activeFolder();
		if (!folder || !await this.confirmDialog.ask({message: 'Remove this folder\'s own settings? It will use its parent\'s settings again.', confirmLabel: 'Remove', danger: true})) {
			return;
		}
		this.planManager.setFolderSettings(folder.id, null);
	}

	public openProgress(): void
	{
		this.progressRequests.open('save');
	}

	/** Applied to the settings as they are now: loading the map's part may have just counted a resource area again. */
	public onLoadFromSaveApply(patch: Partial<PlanSettings> | null): void
	{
		const target = this.progressTargetName();
		const plan = this.activePlan();
		const folder = this.activeFolder();
		if (target !== null) {
			if (patch === null) {
				this.notifications.showSuccess('Loaded your game from the save file.');
			} else if (plan) {
				this.planManager.updateActiveSettings({...plan.settings, ...patch});
				this.notifications.showSuccess(`Updated the settings of "${target}" to your progress.`);
			} else if (folder) {
				// effectiveFolderSettings covers a folder still inheriting; applying the save then gives it custom settings.
				this.planManager.setFolderSettings(folder.id, {...this.planManager.effectiveFolderSettings(folder.id), ...patch});
				this.notifications.showSuccess(`Updated the settings of "${target}" to your progress.`);
			}
		}
		this.progressRequests.close();
	}

	public closeLoadFromSave(): void
	{
		this.progressRequests.close();
	}

	public isGroupTab(tab: CalculatorTab): tab is SettingsGroup
	{
		return (SettingsGroups.all as readonly string[]).includes(tab);
	}

	public isFixedTab(tab: CalculatorTab): boolean
	{
		return this.isGroupTab(tab) && this.fixedGroups().includes(tab);
	}

	public isParentTab(tab: CalculatorTab): boolean
	{
		return this.isGroupTab(tab) && this.parentGroups().includes(tab);
	}

	/** Read-only here: the folder or the parent plan decides. */
	public isLockedTab(tab: CalculatorTab): boolean
	{
		return this.isFixedTab(tab) || this.isParentTab(tab);
	}

	/** A subplan's own group tab, which can be switched back to the parent's values. */
	public isOwnSubplanTab(tab: CalculatorTab): boolean
	{
		return this.isGroupTab(tab) && this.parentPlan() !== null && !this.isLockedTab(tab);
	}

	public setParentGroup(group: SettingsGroup, same: boolean): void
	{
		const plan = this.activePlan();
		if (!plan) {
			return;
		}
		const current = SettingsGroups.parentGroupsOf(plan);
		const groups = same ? [...current, group] : current.filter(entry => entry !== group);
		this.planManager.setParentGroups(plan.id, groups);
	}

	public openParentPlan(): void
	{
		const parent = this.parentPlan();
		if (parent) {
			this.planManager.setActivePlan(parent.id);
		}
	}

	public groupLabel(group: SettingsGroup): string
	{
		return SettingsGroups.labelOf(group);
	}

	/** The name is repeated even when the tab shows it: the tooltip is what carries the tab's hotkey. */
	public fixedTabTooltip(tab: CalculatorTab): string
	{
		const folder = this.fixedFolder();
		if (this.isParentTab(tab)) {
			return `From parent "${this.parentPlan()?.name ?? ''}"`;
		}
		if (!folder || !this.isGroupTab(tab)) {
			return '';
		}
		const pool = tab === 'resources' && folder.resourcePool ? ' (shared pool)' : '';
		return `From folder "${folder.name}"${pool}`;
	}

	public groupMode(group: SettingsGroup): FolderGroupMode
	{
		const folder = this.activeFolder();
		return folder ? this.planManager.folderGroupMode(folder, group) : 'default';
	}

	public async setGroupMode(group: SettingsGroup, mode: FolderGroupMode): Promise<void>
	{
		const folder = this.activeFolder();
		if (folder) {
			await this.folderActions.setGroupMode(folder.id, group, mode);
		}
	}

	public openFolderSettings(): void
	{
		this.folderSettings.show(null);
	}

	public openFixedFolder(): void
	{
		const folder = this.fixedFolder();
		if (folder) {
			this.planManager.setActiveFolder(folder.id);
		}
	}

}
