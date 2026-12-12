import {AfterViewInit, Component, computed, effect, ElementRef, HostListener, OnDestroy, signal, untracked, ViewChild, ChangeDetectionStrategy} from '@angular/core';
import {NgComponentOutlet} from '@angular/common';
import {PlannerSyncNoticesComponent} from '@src/Components/Planner/Sync/PlannerSyncNoticesComponent';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {faBars, faChevronLeft, faChevronRight, faFolderTree, faShareNodes, faXmark} from '@fortawesome/free-solid-svg-icons';
import {ActivatedRoute} from '@angular/router';
import {ModalStackService} from '@src/Components/Common/ModalStackService';
import {PlannerLayoutModeService} from '@src/Components/Planner/Panel/PlannerLayoutModeService';
import {PlanManager} from '@src/Model/Planner/PlanManager';
import {FloatingGroup} from '@src/Components/Planner/Panel/FloatingGroup';
import {PanelContentAreaComponent} from '@src/Components/Planner/Panel/PanelContentAreaComponent';
import {PanelLayoutService} from '@src/Components/Planner/Panel/PanelLayoutService';
import {ShareDialogService} from '@src/Components/Planner/Share/ShareDialogService';
import {PanelDefinition} from '@src/Components/Planner/Panel/PanelDefinition';
import {PanelSide} from '@src/Components/Planner/Panel/PanelSide';
import {PlannerCanvasHintComponent} from '@src/Components/Planner/CanvasHint/PlannerCanvasHintComponent';
import {PlannerBreadcrumbComponent} from '@src/Components/Planner/Breadcrumb/PlannerBreadcrumbComponent';
import {PlannerFloatingWindowComponent} from '@src/Components/Planner/Panel/PlannerFloatingWindowComponent';
import {PlannerRailComponent} from '@src/Components/Planner/Panel/PlannerRailComponent';
import {PlannerStatusBarComponent} from '@src/Components/Planner/StatusBar/PlannerStatusBarComponent';
import {PlannerZoomControlsComponent} from '@src/Components/Planner/ZoomControls/PlannerZoomControlsComponent';
import {SignInBarComponent} from '@src/Components/Auth/SignInBarComponent';
import {SignInPromptService} from '@src/Model/Auth/SignInPromptService';

@Component({
	selector: 'planner-panel-container',
	templateUrl: './PlannerPanelContainerComponent.html',
	imports: [FaIconComponent, PlannerSyncNoticesComponent,
		NgComponentOutlet,
		PanelContentAreaComponent,
		PlannerCanvasHintComponent,
		PlannerBreadcrumbComponent,
		PlannerFloatingWindowComponent,
		PlannerRailComponent,
		PlannerStatusBarComponent,
		PlannerZoomControlsComponent, SignInBarComponent],
	host: {style: 'position: absolute; inset: 0; pointer-events: none;'},
	changeDetection: ChangeDetectionStrategy.Eager,
	styles: [`
		.fw-merge {
			outline: 2px dashed rgba(var(--bs-primary-rgb), 0.8);
			outline-offset: 2px;
		}
		.rail {
			position: absolute;
			left: 0; top: 0; bottom: 0;
			background: #1b2834;
			border-right: 1px solid #34475a;
			pointer-events: auto;
			z-index: 10;
		}

		.mob-nav-wrap {
			position: absolute;
			left: 0; right: 0; bottom: 0;
			height: ${PanelLayoutService.MOBILE_NAV_HEIGHT}px;
			background: #1b2834;
			border-top: 1px solid #34475a;
			pointer-events: auto;
			z-index: 12;
		}
		.mob-nav {
			height: 100%;
			display: flex;
			align-items: stretch;
			overflow-x: auto;
			overflow-y: hidden;
			scrollbar-width: none;
		}
		.mob-nav::-webkit-scrollbar { display: none; }
		.mob-nav-fade {
			position: absolute;
			top: 0; bottom: 0;
			width: 36px;
			display: flex;
			align-items: center;
			color: var(--sf-muted);
			font-size: 0.8rem;
			pointer-events: none;
		}
		.mob-nav-fade.left {
			left: 0;
			justify-content: flex-start;
			padding-left: 4px;
			background: linear-gradient(to right, #1b2834 35%, rgba(16,20,29,0));
		}
		.mob-nav-fade.right {
			right: 0;
			justify-content: flex-end;
			padding-right: 4px;
			background: linear-gradient(to left, #1b2834 35%, rgba(16,20,29,0));
		}
		.mob-tab {
			flex: none;
			min-width: 72px;
			padding: 0 10px;
			display: flex;
			flex-direction: column;
			align-items: center;
			justify-content: center;
			gap: 3px;
			border: none;
			background: transparent;
			color: var(--sf-muted);
			font-size: 0.7rem;
			white-space: nowrap;
			cursor: pointer;
		}
		.mob-tab fa-icon { font-size: 1.05rem; }
		.mob-tab.active { color: #fff; box-shadow: inset 0 2px 0 rgba(var(--bs-primary-rgb), 0.7); }
		.mob-menu-btn {
			position: absolute;
			top: 10px; left: 10px;
			width: 36px; height: 36px;
			border: 1px solid #34475a;
			background: #1b2834;
			color: #d5dde6;
			font-size: 16px;
			cursor: pointer;
			pointer-events: auto;
			z-index: 11;
		}
		.mob-share-btn {
			position: absolute;
			top: 10px; right: 10px;
			width: 36px; height: 36px;
			border: 1px solid #34475a;
			background: #1b2834;
			color: #d5dde6;
			font-size: 16px;
			cursor: pointer;
			pointer-events: auto;
			z-index: 11;
		}
		.mob-sign-in {
			position: absolute;
			left: 0;
			right: 0;
			bottom: ${PanelLayoutService.MOBILE_NAV_HEIGHT}px;
			pointer-events: auto;
			z-index: 8;
		}
		.mob-sync-notices {
			position: absolute;
			top: 54px;
			left: 12px;
			right: 12px;
			pointer-events: none;
			z-index: 9;
		}
		.mob-hint {
			position: absolute;
			left: 0;
			right: 0;
			top: 54px;
			pointer-events: none;
			z-index: 6;
		}
		.mob-zoom {
			position: absolute;
			left: 12px;
			bottom: ${PanelLayoutService.MOBILE_NAV_HEIGHT + 12}px;
			pointer-events: auto;
			z-index: 7;
		}
		.mob-head {
			position: absolute;
			left: 0; right: 0; top: 0;
			height: ${PlannerPanelContainerComponent.MOBILE_HEAD}px;
			display: flex;
			align-items: center;
			gap: 8px;
			padding: 0 8px;
			background: #1b2834;
			border-bottom: 1px solid #34475a;
			color: #d5dde6;
			font-weight: 600;
			pointer-events: auto;
			z-index: 10;
		}
		.mob-head-btn {
			width: 32px; height: 32px;
			border: 1px solid #34475a;
			background: transparent;
			color: #d5dde6;
			cursor: pointer;
		}
		.mob-head-title { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
		.mob-view {
			position: absolute;
			left: 0; right: 0; top: ${PlannerPanelContainerComponent.MOBILE_HEAD}px; bottom: ${PanelLayoutService.MOBILE_NAV_HEIGHT}px;
			background: #213040;
			overflow-y: auto;
			overflow-x: hidden;
			container-type: inline-size;
			container-name: panel;
			pointer-events: auto;
			z-index: 9;
		}
		.mob-head.pane, .mob-view.pane {
			left: 50%;
			border-left: 1px solid #34475a;
		}
		.mob-share-btn.beside-pane {
			right: calc(50% + 10px);
		}
		.mob-plans-btn {
			left: 52px;
		}
		.mob-scrim {
			position: absolute;
			inset: 0;
			background: rgba(0,0,0,0.55);
			pointer-events: auto;
			z-index: 14;
		}
		.mob-drawer {
			position: absolute;
			left: 0; top: 0; bottom: 0;
			width: 78%;
			max-width: 320px;
			background: #213040;
			border-right: 1px solid #34475a;
			overflow-y: auto;
			overflow-x: hidden;
			container-type: inline-size;
			container-name: panel;
			pointer-events: auto;
			z-index: 15;
		}
	`],
})
export class PlannerPanelContainerComponent implements AfterViewInit, OnDestroy
{

	private static readonly MOBILE_HEAD = 44;

	public readonly faBars = faBars;
	public readonly faFolderTree = faFolderTree;
	public readonly faShareNodes = faShareNodes;
	public readonly faXmark = faXmark;
	public readonly faChevronLeft = faChevronLeft;
	public readonly faChevronRight = faChevronRight;

	private readonly navCanScrollLeftSignal = signal(false);
	public readonly navCanScrollLeft = this.navCanScrollLeftSignal.asReadonly();
	private readonly navCanScrollRightSignal = signal(false);
	public readonly navCanScrollRight = this.navCanScrollRightSignal.asReadonly();
	private navResizeObserver: ResizeObserver | null = null;

	/** The bottom bar exists only in the mobile layout - the observer follows it. */
	@ViewChild('mobNav')
	private set mobNav(element: ElementRef<HTMLElement> | undefined)
	{
		this.navResizeObserver?.disconnect();
		this.navResizeObserver = null;
		this.navElement = element?.nativeElement ?? null;
		if (this.navElement && typeof ResizeObserver !== 'undefined') {
			// Firefox has fired this while a computed was mid-evaluation, where the signal write throws NG0600.
			this.navResizeObserver = new ResizeObserver(() => untracked(() => this.updateNavScroll()));
			this.navResizeObserver.observe(this.navElement);
		}
		this.updateNavScroll();
	}

	private navElement: HTMLElement | null = null;

	public readonly isMobile = computed(() => this.layoutMode.sheet());

	/** The canvas stays usable next to a landscape sheet, so its buttons stay too. */
	public readonly canvasControlsShown = computed(() => this.layout.mobileActivePanel() === null || this.layoutMode.landscape());

	public readonly drawerOpen = computed(() => this.layout.mobileDrawerOpen());

	private quickStartOpened = false;

	public readonly mobilePanels = computed<PanelDefinition[]>(() =>
		this.layout.registered().filter(panel => panel.id !== 'plans'));

	private viewReady = false;

	public constructor(
		public readonly layout: PanelLayoutService,
		public readonly shareDialog: ShareDialogService,
		private readonly signInPrompt: SignInPromptService,
		private readonly elementRef: ElementRef<HTMLElement>,
		public readonly layoutMode: PlannerLayoutModeService,
		private readonly planManager: PlanManager,
		private readonly route: ActivatedRoute,
		private readonly modalStack: ModalStackService,
	)
	{
		effect(() => {
			this.layout.railWidth();
			this.layoutMode.sheet();
			this.layoutMode.landscape();
			if (this.viewReady) {
				untracked(() => this.measureAndUpdate());
			}
		});
		// Nothing open on a phone: the blank canvas says nothing, the quick start in the request sheet does.
		effect(() => {
			if (this.quickStartOpened || !this.isMobile() || !this.planManager.loadedForActiveVersion()) {
				return;
			}
			if (this.planManager.activePlanId() !== null || this.planManager.activeFolderId() !== null) {
				this.quickStartOpened = true;
				return;
			}
			const params = this.route.snapshot.paramMap;
			if (params.has('planId') || params.has('shareId')) {
				return;
			}
			this.quickStartOpened = true;
			untracked(() => {
				if (this.layout.mobileActivePanel() === null) {
					this.layout.setMobilePanel('calculator');
				}
			});
		});
	}

	public ngAfterViewInit(): void
	{
		this.viewReady = true;
		this.layoutMode.setPlannerShown(true);
		this.measureAndUpdate();
		document.addEventListener('keydown', this.onEscape, true);
	}

	public ngOnDestroy(): void
	{
		this.navResizeObserver?.disconnect();
		this.layoutMode.setPlannerShown(false);
		document.removeEventListener('keydown', this.onEscape, true);
	}

	/** Capture phase, like the calculation cancel: dialogs and open menus keep their own Escape. */
	private readonly onEscape = (event: KeyboardEvent): void => {
		if (event.key !== 'Escape' || this.layout.maximized() === null || this.modalStack.anyOpen()
			|| document.querySelector('.dropdown-menu.show, planner-context-menu .dropdown-menu') !== null) {
			return;
		}
		event.preventDefault();
		event.stopPropagation();
		this.layout.restoreMaximized();
	};

	@HostListener('window:resize')
	public onWindowResize(): void
	{
		this.measureAndUpdate();
	}

	private measureAndUpdate(): void
	{
		const el = this.elementRef.nativeElement;
		const mobile = this.layoutMode.sheet();
		this.layout.setMobile(mobile, this.layoutMode.landscape() ? Math.round(el.clientWidth / 2) : 0);
		if (!mobile) {
			const rect = el.getBoundingClientRect();
			this.layout.updateAvailableSpace(
				el.clientWidth - this.layout.railWidth(),
				el.clientHeight - PanelLayoutService.STATUS_BAR_HEIGHT,
				rect.left + this.layout.railWidth(),
				rect.top,
			);
		}
	}

	public openDrawer(): void
	{
		this.layout.setMobileDrawerOpen(true);
	}

	public closeDrawer(): void
	{
		this.layout.setMobileDrawerOpen(false);
	}

	public toggleMobilePanel(id: string): void
	{
		this.layout.setMobilePanel(this.layout.mobileActivePanel()?.id === id ? null : id);
	}

	public updateNavScroll(): void
	{
		const nav = this.navElement;
		if (!nav) {
			this.navCanScrollLeftSignal.set(false);
			this.navCanScrollRightSignal.set(false);
			return;
		}
		this.navCanScrollLeftSignal.set(nav.scrollLeft > 2);
		this.navCanScrollRightSignal.set(nav.scrollLeft + nav.clientWidth < nav.scrollWidth - 2);
	}

	public readonly leftOpen  = computed(() => this.layout.activeLeft()  !== null);
	public readonly rightOpen = computed(() => this.layout.activeRight() !== null);
	public readonly topOpen   = computed(() => this.layout.activeTop()   !== null);

	/** Over the graph and every other panel, but not over the rail. */
	private get maximizedStyle(): string
	{
		return `position:absolute;left:${this.layout.railWidth()}px;right:0;top:0;bottom:0;pointer-events:auto;z-index:40;`;
	}

	public get leftPanelStyle(): string
	{
		if (this.layout.isMaximizedSide('left')) {
			return this.maximizedStyle;
		}
		const w = this.layout.sizes().left;
		return `position:absolute;left:${this.layout.railWidth()}px;top:0;bottom:0;width:${w}px;pointer-events:auto;z-index:9;`;
	}

	public get rightPanelStyle(): string
	{
		if (this.layout.isMaximizedSide('right')) {
			return this.maximizedStyle;
		}
		const w = this.layout.sizes().right;
		return `position:absolute;right:0;top:0;bottom:0;width:${w}px;pointer-events:auto;z-index:9;`;
	}

	public get topPanelStyle(): string
	{
		if (this.layout.isMaximizedSide('top')) {
			return this.maximizedStyle;
		}
		const sizes = this.layout.sizes();
		const l = this.layout.railWidth() + (this.leftOpen() ? sizes.left : 0);
		const r = this.rightOpen() ? sizes.right : 0;
		return `position:absolute;left:${l}px;right:${r}px;top:0;height:${sizes.top}px;pointer-events:auto;z-index:8;`;
	}

	public get statusBarStyle(): string
	{
		const sizes = this.layout.sizes();
		const l = this.layout.railWidth() + (this.leftOpen() ? sizes.left : 0);
		const r = this.rightOpen() ? sizes.right : 0;
		return `position:absolute;left:${l}px;right:${r}px;bottom:0;height:${PanelLayoutService.STATUS_BAR_HEIGHT}px;pointer-events:auto;z-index:8;`;
	}

	public get canvasHintStyle(): string
	{
		const sizes = this.layout.sizes();
		const l = this.layout.railWidth() + (this.leftOpen() ? sizes.left : 0);
		const r = this.rightOpen() ? sizes.right : 0;
		const t = this.topOpen() ? sizes.top : 0;
		const b = PanelLayoutService.STATUS_BAR_HEIGHT + this.signInPrompt.barHeight();
		return `position:absolute;left:${l}px;right:${r}px;top:${t}px;bottom:${b}px;pointer-events:none;z-index:6;`;
	}

	/** Below the breadcrumb row, so the two never cover each other. */
	public get syncNoticesStyle(): string
	{
		const sizes = this.layout.sizes();
		const l = this.layout.railWidth() + (this.leftOpen() ? sizes.left : 0) + 12;
		const r = (this.rightOpen() ? sizes.right : 0) + 12;
		const t = (this.topOpen() ? sizes.top : 0) + 52;
		return `position:absolute;left:${l}px;right:${r}px;top:${t}px;pointer-events:none;z-index:8;`;
	}

	public get breadcrumbStyle(): string
	{
		const sizes = this.layout.sizes();
		const l = this.layout.railWidth() + (this.leftOpen() ? sizes.left : 0) + 12;
		const r = (this.rightOpen() ? sizes.right : 0) + 12;
		const t = (this.topOpen() ? sizes.top : 0) + 12;
		return `position:absolute;left:${l}px;top:${t}px;max-width:calc(100% - ${l + r}px);pointer-events:auto;z-index:7;`;
	}

	public get zoomStyle(): string
	{
		const sizes = this.layout.sizes();
		const l = this.layout.railWidth() + (this.leftOpen() ? sizes.left : 0) + 12;
		const b = PanelLayoutService.STATUS_BAR_HEIGHT + this.signInPrompt.barHeight() + 12;
		return `position:absolute;left:${l}px;bottom:${b}px;pointer-events:auto;z-index:7;`;
	}

	public get signInStyle(): string
	{
		const sizes = this.layout.sizes();
		const l = this.layout.railWidth() + (this.leftOpen() ? sizes.left : 0);
		const r = this.rightOpen() ? sizes.right : 0;
		return `position:absolute;left:${l}px;right:${r}px;bottom:${PanelLayoutService.STATUS_BAR_HEIGHT}px;pointer-events:auto;z-index:8;`;
	}

	public mobileZoomBottom(): number
	{
		return PanelLayoutService.MOBILE_NAV_HEIGHT + this.signInPrompt.barHeight() + 12;
	}

	public floatWrapStyle(group: FloatingGroup, stackIndex: number): string
	{
		if (this.layout.isMaximizedGroup(group.id)) {
			return this.maximizedStyle;
		}
		return `position:absolute;left:${this.layout.railWidth() + group.x}px;top:${group.y}px;`
			+ `width:${group.width}px;height:${group.height}px;`
			+ `pointer-events:auto;z-index:${15 + stackIndex};`;
	}

	public dockPreviewStyle(side: PanelSide): string
	{
		const sizes = this.layout.sizes();
		const base = 'position:absolute;background:rgba(var(--bs-primary-rgb), 0.14);'
			+ 'border:2px dashed rgba(var(--bs-primary-rgb), 0.65);pointer-events:none;z-index:20;';
		if (side === 'left') {
			return base + `left:${this.layout.railWidth()}px;top:0;bottom:0;width:${sizes.left}px;`;
		}
		if (side === 'right') {
			return base + `right:0;top:0;bottom:0;width:${sizes.right}px;`;
		}
		const l = this.layout.railWidth() + (this.leftOpen() ? sizes.left : 0);
		const r = this.rightOpen() ? sizes.right : 0;
		return base + `left:${l}px;right:${r}px;top:0;height:${sizes.top}px;`;
	}

}
