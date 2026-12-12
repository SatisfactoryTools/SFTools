import {computed, Injectable, OnDestroy, signal, untracked} from '@angular/core';
import {toObservable} from '@angular/core/rxjs-interop';
import {Subscription} from 'rxjs';
import {debounceTime, distinctUntilChanged, filter, skip} from 'rxjs/operators';
import {CanvasInsets} from '@src/Components/Planner/Panel/CanvasInsets';
import {FloatingGroup} from '@src/Components/Planner/Panel/FloatingGroup';
import {PanelAlias} from '@src/Components/Planner/Panel/PanelAlias';
import {PanelDefinition} from '@src/Components/Planner/Panel/PanelDefinition';
import {PanelLayoutState} from '@src/Components/Planner/Panel/PanelLayoutState';
import {PanelMaximized} from '@src/Components/Planner/Panel/PanelMaximized';
import {PanelRuntimeState} from '@src/Components/Planner/Panel/PanelRuntimeState';
import {PanelSide} from '@src/Components/Planner/Panel/PanelSide';
import {RailMetrics} from '@src/Components/Planner/Panel/RailMetrics';
import {RailSizes} from '@src/Components/Planner/Panel/RailSizes';
import {HelpTopicId} from '@src/Model/Help/HelpTopicId';
import {SettingsManager} from '@src/Model/Settings/SettingsManager';
import {SignInPromptService} from '@src/Model/Auth/SignInPromptService';
import {RootFontSize} from '@src/Model/RootFontSize';

@Injectable()
export class PanelLayoutService implements OnDestroy
{

	private static readonly MIN_SIZE = 100;
	private static readonly DOCK_ZONE = 56;
	private static readonly OCCUPIED_DOCK_ZONE = 100;
	private static readonly FLOAT_WIDTH = 300;
	private static readonly FLOAT_HEIGHT = 340;
	private static readonly FLOAT_MIN_WIDTH = 220;
	private static readonly FLOAT_MIN_HEIGHT = 140;
	private static readonly TAB_BAR_HEIGHT = 36;
	public static readonly STATUS_BAR_HEIGHT = 32;
	public static readonly MOBILE_NAV_HEIGHT = 56;
	// Starting and floating sizes are at the 16px default text size and grow with the browser's text size (RootFontSize).
	private static readonly START_TOP_SIZE = 340;
	private static readonly START_SIDE_SIZE = 320;
	private static readonly START_TOP_SHARE = 0.35;
	private static readonly SHORT_SCREEN_HEIGHT = 800;
	private static readonly DOCK_ON_RESTORE: readonly string[] = ['codex', 'help'];

	private readonly registeredSignal = signal<PanelDefinition[]>([]);
	public readonly registered = this.registeredSignal.asReadonly();

	private readonly aliases = new Map<string, PanelAlias>();

	// Autosave starts only once the remembered layout is applied, so the default layout never overwrites the saved one.
	private readonly restoredSignal = signal(false);
	private readonly saveSubscription: Subscription;

	private readonly statesSignal = signal<Map<string, PanelRuntimeState>>(new Map());

	private readonly sideTabsSignal = signal<Record<PanelSide, string[]>>({
		left: [], right: [], top: [],
	});

	private readonly activeTabIdsSignal = signal<Record<PanelSide, string | null>>({
		left: null, right: null, top: null,
	});

	// Array order is the stacking order (last = topmost).
	private readonly floatingGroupsSignal = signal<FloatingGroup[]>([]);
	public readonly floatingGroups = this.floatingGroupsSignal.asReadonly();

	private readonly sizesSignal = signal<Record<PanelSide, number>>({
		left: RootFontSize.scale(PanelLayoutService.START_SIDE_SIZE),
		right: RootFontSize.scale(PanelLayoutService.START_SIDE_SIZE),
		top: RootFontSize.scale(PanelLayoutService.START_TOP_SIZE),
	});
	public readonly sizes = this.sizesSignal.asReadonly();

	private readonly dockPreviewSignal = signal<PanelSide | null>(null);
	public readonly dockPreview = this.dockPreviewSignal.asReadonly();

	private readonly mergePreviewSignal = signal<string | null>(null);
	public readonly mergePreview = this.mergePreviewSignal.asReadonly();

	// Infinity until first measurement so pre-init sizes are never clamped.
	private availableWidth = Infinity;
	private availableHeight = Infinity;
	private originX = 0;
	private originY = 0;
	private groupCounter = 0;

	public readonly activeLeft = computed(() => this.activeDockedPanel('left'));
	public readonly activeRight = computed(() => this.activeDockedPanel('right'));
	public readonly activeTop = computed(() => this.activeDockedPanel('top'));

	private readonly mobileSignal = signal(false);
	public readonly isMobile = this.mobileSignal.asReadonly();

	private readonly mobilePaneWidthSignal = signal(0);

	private readonly mobileDrawerOpenSignal = signal(false);
	public readonly mobileDrawerOpen = this.mobileDrawerOpenSignal.asReadonly();

	// Never saved: a maximised panel is a quick look, and the next visit starts with the sizes the user picked.
	private readonly maximizedSignal = signal<PanelMaximized | null>(null);
	public readonly maximized = computed<PanelMaximized | null>(() => {
		const maximized = this.maximizedSignal();
		if (maximized === null) {
			return null;
		}
		if (maximized.kind === 'side') {
			return this.activeDockedPanel(maximized.side) !== null ? maximized : null;
		}
		return this.floatingGroupsSignal().some(group => group.id === maximized.groupId) ? maximized : null;
	});

	public readonly rail = computed<RailMetrics>(() => RailSizes.of(this.settings.planner().railSize));
	public readonly railWidth = computed(() => this.rail().width);

	public readonly canvasInsets = computed<CanvasInsets>(() => {
		const bar = this.signInPrompt.barHeight();
		if (this.mobileSignal()) {
			const pane = this.mobileActivePanel() !== null ? this.mobilePaneWidthSignal() : 0;
			return {left: 0, right: pane, top: 0, bottom: PanelLayoutService.MOBILE_NAV_HEIGHT + bar};
		}
		const sizes = this.sizes();
		return {
			left: this.railWidth() + (this.activeLeft() !== null ? sizes.left : 0),
			right: this.activeRight() !== null ? sizes.right : 0,
			top: this.activeTop() !== null ? sizes.top : 0,
			bottom: PanelLayoutService.STATUS_BAR_HEIGHT + bar,
		};
	});

	public constructor(
		private readonly settings: SettingsManager,
		private readonly signInPrompt: SignInPromptService,
	)
	{
		// The key dedupe skips no-op emissions; skip(1) drops the just-restored snapshot.
		// Firefox has fired the debounce timer while a computed was mid-evaluation, where the signal write throws NG0600.
		this.saveSubscription = toObservable(computed(() =>
			this.restoredSignal() ? JSON.stringify(this.snapshot()) : null,
		)).pipe(
			filter((key): key is string => key !== null),
			distinctUntilChanged(),
			skip(1),
			debounceTime(750),
		).subscribe(() => untracked(() => this.settings.updatePanels(this.snapshot())));
	}

	public ngOnDestroy(): void
	{
		this.saveSubscription.unsubscribe();
	}

	/** paneWidth: the landscape sheet beside the graph, 0 when a sheet covers the whole screen. */
	public setMobile(mobile: boolean, paneWidth: number): void
	{
		this.mobileSignal.set(mobile);
		this.mobilePaneWidthSignal.set(mobile ? paneWidth : 0);
		if (!mobile) {
			this.mobileDrawerOpenSignal.set(false);
		}
	}

	public setMobileDrawerOpen(open: boolean): void
	{
		this.mobileDrawerOpenSignal.set(open);
	}

	public isMaximizedSide(side: PanelSide): boolean
	{
		const maximized = this.maximized();
		return maximized?.kind === 'side' && maximized.side === side;
	}

	public isMaximizedGroup(groupId: string): boolean
	{
		const maximized = this.maximized();
		return maximized?.kind === 'group' && maximized.groupId === groupId;
	}

	public toggleMaximizedSide(side: PanelSide): void
	{
		this.maximizedSignal.set(this.isMaximizedSide(side) ? null : {kind: 'side', side});
	}

	public toggleMaximizedGroup(groupId: string): void
	{
		this.maximizedSignal.set(this.isMaximizedGroup(groupId) ? null : {kind: 'group', groupId});
	}

	public restoreMaximized(): void
	{
		this.maximizedSignal.set(null);
	}

	/** Sets the top dock or a floating window to the height its content needs, within the space there is. */
	public fitHeight(target: PanelMaximized, contentHeight: number): void
	{
		const height = Math.ceil(contentHeight + PanelLayoutService.TAB_BAR_HEIGHT + 4);
		if (target.kind === 'side') {
			if (target.side === 'top') {
				this.setSize('top', height);
			}
			return;
		}
		const group = this.floatingGroupsSignal().find(g => g.id === target.groupId);
		if (group) {
			this.resizeGroup(group.id, group.width, height);
		}
	}

	public snapshot(): PanelLayoutState
	{
		return {
			states: Object.fromEntries(this.statesSignal()),
			sideTabs: this.sideTabsSignal(),
			activeTabIds: this.activeTabIdsSignal(),
			floatingGroups: this.floatingGroupsSignal(),
			sizes: this.sizesSignal(),
		};
	}

	/** Call once, after every panel is registered: unknown panel ids are dropped. */
	public applyLayout(saved: PanelLayoutState | null, windowHeight: number): void
	{
		if (saved && saved.states && saved.sideTabs && saved.sizes) {
			const state = this.withoutRestoredFloats(saved);
			const known = new Set(this.registeredSignal().map(p => p.id));
			const keep = (ids: string[] | undefined): string[] => (ids ?? []).filter(id => known.has(id));

			const states = new Map(this.statesSignal());
			Object.entries(state.states).forEach(([id, runtime]) => {
				if (known.has(id)) {
					states.set(id, runtime);
				}
			});
			this.statesSignal.set(states);

			const sideTabs: Record<PanelSide, string[]> = {
				left: keep(state.sideTabs.left),
				right: keep(state.sideTabs.right),
				top: keep(state.sideTabs.top),
			};
			this.sideTabsSignal.set(sideTabs);

			const activeFor = (side: PanelSide): string | null => {
				const wanted = state.activeTabIds?.[side] ?? null;
				return wanted !== null && sideTabs[side].includes(wanted) ? wanted : (sideTabs[side][0] ?? null);
			};
			this.activeTabIdsSignal.set({left: activeFor('left'), right: activeFor('right'), top: activeFor('top')});

			const groups = (state.floatingGroups ?? [])
				.map(group => ({...group, tabIds: keep(group.tabIds)}))
				.filter(group => group.tabIds.length > 0)
				.map(group => ({...group, activeTabId: group.tabIds.includes(group.activeTabId) ? group.activeTabId : group.tabIds[0]}));
			this.floatingGroupsSignal.set(groups);
			// Keep new group ids from colliding with the restored ones.
			this.groupCounter = groups.reduce((max, g) => Math.max(max, Number(g.id.replace('group-', '')) || 0), 0);

			this.sizesSignal.set({
				left: state.sizes.left ?? RootFontSize.scale(PanelLayoutService.START_SIDE_SIZE),
				right: state.sizes.right ?? RootFontSize.scale(PanelLayoutService.START_SIDE_SIZE),
				top: state.sizes.top ?? RootFontSize.scale(PanelLayoutService.START_TOP_SIZE),
			});
		} else {
			this.applyStartingLayout(windowHeight);
		}
		this.restoredSignal.set(true);
	}

	/** First visit or after a reset: a top dock that leaves the graph most of a laptop screen, and on short screens no Plans panel. */
	private applyStartingLayout(windowHeight: number): void
	{
		const top = Math.min(RootFontSize.scale(PanelLayoutService.START_TOP_SIZE), Math.round(windowHeight * PanelLayoutService.START_TOP_SHARE));
		this.sizesSignal.update(sizes => ({...sizes, top: Math.max(PanelLayoutService.MIN_SIZE, top)}));
		if (windowHeight < PanelLayoutService.SHORT_SCREEN_HEIGHT) {
			this.closePanel('plans');
		}
	}

	/** A window left floating last time would cover the Plans panel on the next visit; only a place the user docked it to is kept. */
	private withoutRestoredFloats(state: PanelLayoutState): PanelLayoutState
	{
		const resettable = new Set(PanelLayoutService.DOCK_ON_RESTORE.filter(id => state.states[id]?.floating === true));
		if (resettable.size === 0) {
			return state;
		}
		const states = {...state.states};
		resettable.forEach(id => {
			const definition = this.panelById(id);
			states[id] = {side: definition?.defaultSide ?? 'right', open: false, floating: false};
		});
		return {
			...state,
			states,
			floatingGroups: (state.floatingGroups ?? [])
				.map(group => {
					const tabIds = group.tabIds.filter(id => !resettable.has(id));
					return {...group, tabIds, activeTabId: tabIds.includes(group.activeTabId) ? group.activeTabId : (tabIds[0] ?? group.activeTabId)};
				})
				.filter(group => group.tabIds.length > 0),
		};
	}

	public register(panel: PanelDefinition): void
	{
		this.registeredSignal.update(panels => [...panels, panel]);
		this.setState(panel.id, {
			side: panel.defaultSide,
			open: false,
			floating: panel.defaultFloating ?? false,
		});
		if (panel.openByDefault) {
			this.openPanel(panel.id);
		}
	}

	public registerAlias(alias: PanelAlias): void
	{
		this.aliases.set(alias.id, alias);
	}

	/** True for a panel or an alias of one, i.e. anything focusPanel can open. */
	public knows(id: string): boolean
	{
		return this.aliases.has(id) || this.panelById(id) !== null;
	}

	public labelOf(id: string): string | null
	{
		const alias = this.aliases.get(id);
		if (alias !== undefined) {
			return `${alias.label} (${this.panelById(alias.panelId)?.label ?? ''})`;
		}
		return this.panelById(id)?.label ?? null;
	}

	/** Panels with tabs of their own point help at the tab in view. */
	public helpTopicOf(panel: PanelDefinition | null): HelpTopicId | null
	{
		if (panel === null) {
			return null;
		}
		for (const alias of this.aliases.values()) {
			if (alias.panelId === panel.id && alias.isActive()) {
				return alias.helpTopic;
			}
		}
		return panel.helpTopic ?? null;
	}

	public isOpen(id: string): boolean
	{
		return this.statesSignal().get(id)?.open ?? false;
	}

	public toggleFromRail(id: string): void
	{
		if (this.isVisible(id)) {
			this.closePanel(id);
		} else {
			this.focusPanel(id);
		}
	}

	/** The panel keys (Alt+1…): open the panel and move focus into it; pressed again while focus is inside, close it. */
	public focusOrClose(id: string): void
	{
		const alias = this.aliases.get(id);
		const panelId = alias?.panelId ?? id;
		const shown = this.mobileSignal() && panelId !== 'plans'
			? this.mobileActivePanelIdSignal() === panelId
			: this.isVisible(panelId);
		const element = this.panelElement(panelId);
		if (shown && element !== null && element.contains(document.activeElement) && (alias === undefined || alias.isActive())) {
			this.closePanel(panelId);
			return;
		}
		this.focusPanel(id);
		// The panel renders on the next change detection, so its element may not exist yet.
		setTimeout(() => this.panelElement(panelId)?.focus({preventScroll: true}));
	}

	private panelElement(id: string): HTMLElement | null
	{
		return document.querySelector<HTMLElement>(`[data-panel-id="${CSS.escape(id)}"]`);
	}

	public isVisible(id: string): boolean
	{
		const state = this.statesSignal().get(id);
		if (!state?.open) {
			return false;
		}
		if (!state.floating) {
			return this.activeTabIdsSignal()[state.side] === id;
		}
		const groups = this.floatingGroupsSignal();
		const group = groups.find(g => g.tabIds.includes(id));
		return group !== undefined && group.activeTabId === id && groups[groups.length - 1] === group;
	}

	public focusPanel(id: string): void
	{
		const alias = this.aliases.get(id);
		if (alias !== undefined) {
			alias.activate();
			this.focusPanel(alias.panelId);
			return;
		}
		if (this.mobileSignal() && id !== 'plans') {
			this.setMobilePanel(id);
			return;
		}
		const state = this.statesSignal().get(id);
		if (!state) return;
		if (!state.open) {
			this.openPanel(id);
			return;
		}
		if (state.floating) {
			const groupId = this.groupIdOf(id);
			if (groupId) {
				this.selectFloatingTab(groupId, id);
				this.bringToFront(groupId);
			}
		} else {
			this.selectTab(state.side, id);
		}
	}

	public openPanel(id: string): void
	{
		if (this.mobileSignal() && id !== 'plans') {
			this.setMobilePanel(id);
			return;
		}
		const state = this.statesSignal().get(id);
		if (!state || state.open) return;
		this.setState(id, {...state, open: true});
		if (state.floating) {
			this.createGroupWith(id, this.cascadePosition());
		} else {
			this.addTab(state.side, id);
			this.clampCombinedWidth();
		}
	}

	public closePanel(id: string): void
	{
		if (this.mobileSignal()) {
			if (this.mobileActivePanelIdSignal() === id) {
				this.setMobilePanel(null);
			}
			return;
		}
		const state = this.statesSignal().get(id);
		if (!state || !state.open) return;
		this.setState(id, {...state, open: false});
		if (state.floating) {
			this.removeFromGroup(id);
		} else {
			this.removeTab(state.side, id);
		}
	}

	public floatPanel(id: string): void
	{
		const state = this.statesSignal().get(id);
		if (!state) return;

		if (state.open && state.floating) {
			const group = this.groupOf(id);
			if (!group || group.tabIds.length === 1) return;
			this.removeFromGroup(id);
			this.createGroupWith(id, {x: group.x + 24, y: group.y + 24});
			return;
		}

		if (state.open && !state.floating) {
			this.removeTab(state.side, id);
		}
		this.setState(id, {...state, floating: true, open: true});
		this.createGroupWith(id, this.cascadePosition());
	}

	public dockPanel(id: string, side: PanelSide): void
	{
		const state = this.statesSignal().get(id);
		if (!state) return;
		if (state.open && state.floating) {
			this.removeFromGroup(id);
		}
		if (state.open && !state.floating) {
			this.removeTab(state.side, id);
		}
		this.setState(id, {...state, side, floating: false, open: true});
		this.addTab(side, id);
		this.clampCombinedWidth();
	}

	public moveIntoGroup(panelId: string, groupId: string): void
	{
		const state = this.statesSignal().get(panelId);
		if (!state) return;
		if (this.groupIdOf(panelId) === groupId) return;
		if (state.open && state.floating) {
			this.removeFromGroup(panelId);
		}
		if (state.open && !state.floating) {
			this.removeTab(state.side, panelId);
		}
		this.setState(panelId, {...state, floating: true, open: true});
		this.floatingGroupsSignal.update(groups => groups.map(g => g.id === groupId
			? {...g, tabIds: g.tabIds.includes(panelId) ? g.tabIds : [...g.tabIds, panelId], activeTabId: panelId}
			: g));
		this.bringToFront(groupId);
	}

	public selectTab(side: PanelSide, id: string): void
	{
		if (!this.sideTabsSignal()[side].includes(id)) return;
		this.activeTabIdsSignal.update(active => ({...active, [side]: id}));
	}

	public tabsFor(side: PanelSide): PanelDefinition[]
	{
		return this.defsFor(this.sideTabsSignal()[side]);
	}

	public panelsInGroup(group: FloatingGroup): PanelDefinition[]
	{
		return this.defsFor(group.tabIds);
	}

	public groupIdOf(panelId: string): string | null
	{
		return this.groupOf(panelId)?.id ?? null;
	}

	public selectFloatingTab(groupId: string, panelId: string): void
	{
		this.floatingGroupsSignal.update(groups => groups.map(g =>
			g.id === groupId && g.tabIds.includes(panelId) ? {...g, activeTabId: panelId} : g));
	}

	public bringToFront(groupId: string): void
	{
		this.floatingGroupsSignal.update(groups => {
			const index = groups.findIndex(g => g.id === groupId);
			if (index < 0 || index === groups.length - 1) return groups;
			return [...groups.slice(0, index), ...groups.slice(index + 1), groups[index]];
		});
	}

	public moveGroup(groupId: string, x: number, y: number): void
	{
		this.floatingGroupsSignal.update(groups => groups.map(g => {
			if (g.id !== groupId) return g;
			const position = this.clampGroupPosition(x, y, g.width, g.height);
			return {...g, x: position.x, y: position.y};
		}));
	}

	public resizeGroup(groupId: string, width: number, height: number): void
	{
		this.floatingGroupsSignal.update(groups => groups.map(g => {
			if (g.id !== groupId) return g;
			const maxWidth = this.availableWidth === Infinity ? Infinity : this.availableWidth - g.x;
			const maxHeight = this.availableHeight === Infinity ? Infinity : this.availableHeight - g.y;
			return {
				...g,
				width: Math.max(RootFontSize.scale(PanelLayoutService.FLOAT_MIN_WIDTH), Math.min(width, maxWidth)),
				height: Math.max(RootFontSize.scale(PanelLayoutService.FLOAT_MIN_HEIGHT), Math.min(height, maxHeight)),
			};
		}));
	}

	public dragFloatingTo(panelId: string, contentX: number, contentY: number, grabX: number, grabY: number): void
	{
		const group = this.groupOf(panelId);
		if (group) {
			this.moveGroup(group.id, contentX - grabX, contentY - grabY);
		}
	}

	public pointerToContent(clientX: number, clientY: number): {x: number; y: number}
	{
		return {x: clientX - this.originX, y: clientY - this.originY};
	}

	public updateDragPreview(contentX: number, contentY: number, excludeGroupId: string | null): void
	{
		if (this.availableWidth === Infinity) {
			this.dockPreviewSignal.set(null);
			this.mergePreviewSignal.set(null);
			return;
		}

		const groups = this.floatingGroupsSignal();
		for (let i = groups.length - 1; i >= 0; i--) {
			const g = groups[i];
			if (g.id === excludeGroupId) continue;
			if (contentX >= g.x && contentX <= g.x + g.width
				&& contentY >= g.y && contentY <= g.y + PanelLayoutService.TAB_BAR_HEIGHT) {
				this.mergePreviewSignal.set(g.id);
				this.dockPreviewSignal.set(null);
				return;
			}
		}
		this.mergePreviewSignal.set(null);

		// An occupied side gets a wider edge strip (merges in as a tab) but never the whole panel, so floating windows can hover over docked panels without snapping.
		const leftZone = this.activeDockedPanel('left') !== null ? PanelLayoutService.OCCUPIED_DOCK_ZONE : PanelLayoutService.DOCK_ZONE;
		const rightZone = this.activeDockedPanel('right') !== null ? PanelLayoutService.OCCUPIED_DOCK_ZONE : PanelLayoutService.DOCK_ZONE;
		const topZone = this.activeDockedPanel('top') !== null ? PanelLayoutService.OCCUPIED_DOCK_ZONE : PanelLayoutService.DOCK_ZONE;

		let preview: PanelSide | null = null;
		if (contentX < leftZone) {
			preview = 'left';
		} else if (contentX > this.availableWidth - rightZone) {
			preview = 'right';
		} else if (contentY < topZone) {
			preview = 'top';
		}
		this.dockPreviewSignal.set(preview);
	}

	public completeFloatDrag(panelId: string): void
	{
		const merge = this.mergePreviewSignal();
		const dock = this.dockPreviewSignal();
		this.mergePreviewSignal.set(null);
		this.dockPreviewSignal.set(null);
		if (merge) {
			this.moveIntoGroup(panelId, merge);
		} else if (dock) {
			this.dockPanel(panelId, dock);
		}
	}

	public completeGroupDrag(groupId: string): void
	{
		const merge = this.mergePreviewSignal();
		const dock = this.dockPreviewSignal();
		this.mergePreviewSignal.set(null);
		this.dockPreviewSignal.set(null);

		const group = this.floatingGroupsSignal().find(g => g.id === groupId);
		if (!group) return;

		if (merge && merge !== groupId) {
			group.tabIds.forEach(id => this.moveIntoGroup(id, merge));
			this.selectFloatingTab(merge, group.activeTabId);
		} else if (dock) {
			group.tabIds.forEach(id => this.dockPanel(id, dock));
			this.selectTab(dock, group.activeTabId);
		}
	}

	public setSize(side: PanelSide, size: number): void
	{
		this.sizesSignal.update(sizes => {
			if (side === 'top') {
				return {...sizes, top: Math.max(PanelLayoutService.MIN_SIZE, Math.min(size, this.availableHeight))};
			}

			const other: PanelSide = side === 'left' ? 'right' : 'left';
			const otherOpen = this.hasDocked(other);
			const maxForSide = otherOpen
				? Math.max(PanelLayoutService.MIN_SIZE, this.availableWidth - sizes[other])
				: this.availableWidth;

			return {...sizes, [side]: Math.max(PanelLayoutService.MIN_SIZE, Math.min(size, maxForSide))};
		});
	}

	private readonly mobileActivePanelIdSignal = signal<string | null>(null);
	public readonly mobileActivePanel = computed(() => {
		const id = this.mobileActivePanelIdSignal();
		if (!id) return null;
		return this.registeredSignal().find(p => p.id === id) ?? null;
	});

	public setMobilePanel(id: string | null): void
	{
		this.mobileActivePanelIdSignal.set(id);
	}

	public panelById(id: string): PanelDefinition | null
	{
		return this.registeredSignal().find(p => p.id === id) ?? null;
	}

	public updateAvailableSpace(width: number, height: number, originX: number, originY: number): void
	{
		this.availableWidth = width;
		this.availableHeight = height;
		this.originX = originX;
		this.originY = originY;

		this.sizesSignal.update(sizes => {
			let {left, right, top} = sizes;

			top   = Math.max(PanelLayoutService.MIN_SIZE, Math.min(top,   height));
			left  = Math.max(PanelLayoutService.MIN_SIZE, Math.min(left,  width));
			right = Math.max(PanelLayoutService.MIN_SIZE, Math.min(right, width));

			const leftOpen  = this.hasDocked('left');
			const rightOpen = this.hasDocked('right');
			if (leftOpen && rightOpen && left + right > width) {
				const ratio = width / (left + right);
				left  = Math.max(PanelLayoutService.MIN_SIZE, Math.floor(left  * ratio));
				right = Math.max(PanelLayoutService.MIN_SIZE, Math.floor(right * ratio));
			}

			return {left, right, top};
		});

		this.floatingGroupsSignal.update(groups => groups.map(g => {
			const groupWidth = Math.max(PanelLayoutService.FLOAT_MIN_WIDTH, Math.min(g.width, width));
			const groupHeight = Math.max(PanelLayoutService.FLOAT_MIN_HEIGHT, Math.min(g.height, height));
			const position = this.clampGroupPosition(g.x, g.y, groupWidth, groupHeight);
			return position.x === g.x && position.y === g.y && groupWidth === g.width && groupHeight === g.height
				? g
				: {...g, x: position.x, y: position.y, width: groupWidth, height: groupHeight};
		}));
	}

	private clampCombinedWidth(): void
	{
		if (this.availableWidth === Infinity) return;

		if (!this.hasDocked('left') || !this.hasDocked('right')) return;

		this.sizesSignal.update(sizes => {
			if (sizes.left + sizes.right <= this.availableWidth) return sizes;
			const ratio = this.availableWidth / (sizes.left + sizes.right);
			return {
				...sizes,
				left:  Math.max(PanelLayoutService.MIN_SIZE, Math.floor(sizes.left  * ratio)),
				right: Math.max(PanelLayoutService.MIN_SIZE, Math.floor(sizes.right * ratio)),
			};
		});
	}

	private hasDocked(side: PanelSide): boolean
	{
		return this.sideTabsSignal()[side].length > 0;
	}

	private activeDockedPanel(side: PanelSide): PanelDefinition | null
	{
		const id = this.activeTabIdsSignal()[side];
		if (!id || !this.sideTabsSignal()[side].includes(id)) return null;
		return this.registeredSignal().find(p => p.id === id) ?? null;
	}

	private addTab(side: PanelSide, id: string): void
	{
		this.sideTabsSignal.update(tabs => tabs[side].includes(id)
			? tabs
			: {...tabs, [side]: [...tabs[side], id]});
		this.activeTabIdsSignal.update(active => ({...active, [side]: id}));
	}

	private removeTab(side: PanelSide, id: string): void
	{
		this.sideTabsSignal.update(tabs => ({...tabs, [side]: tabs[side].filter(t => t !== id)}));
		this.activeTabIdsSignal.update(active => {
			if (active[side] !== id) return active;
			const remaining = this.sideTabsSignal()[side];
			return {...active, [side]: remaining.length > 0 ? remaining[remaining.length - 1] : null};
		});
	}

	private groupOf(panelId: string): FloatingGroup | null
	{
		return this.floatingGroupsSignal().find(g => g.tabIds.includes(panelId)) ?? null;
	}

	private createGroupWith(id: string, position: {x: number; y: number}): void
	{
		const definition = this.panelById(id);
		const width = RootFontSize.scale(definition?.defaultFloatWidth ?? PanelLayoutService.FLOAT_WIDTH);
		const height = RootFontSize.scale(definition?.defaultFloatHeight ?? PanelLayoutService.FLOAT_HEIGHT);
		const clamped = this.clampGroupPosition(position.x, position.y, width, height);
		this.groupCounter++;
		this.floatingGroupsSignal.update(groups => [...groups, {
			id: `group-${this.groupCounter}`,
			tabIds: [id],
			activeTabId: id,
			x: clamped.x,
			y: clamped.y,
			width,
			height,
		}]);
	}

	private clampGroupPosition(x: number, y: number, width: number, height: number): {x: number; y: number}
	{
		if (this.availableWidth === Infinity) return {x, y};
		const maxX = Math.max(0, this.availableWidth - width);
		const maxY = Math.max(0, this.availableHeight - height);
		return {
			x: Math.max(0, Math.min(x, maxX)),
			y: Math.max(0, Math.min(y, maxY)),
		};
	}

	private removeFromGroup(panelId: string): void
	{
		this.floatingGroupsSignal.update(groups => groups
			.map(g => {
				if (!g.tabIds.includes(panelId)) return g;
				const tabIds = g.tabIds.filter(t => t !== panelId);
				return {
					...g,
					tabIds,
					activeTabId: g.activeTabId === panelId && tabIds.length > 0
						? tabIds[tabIds.length - 1]
						: g.activeTabId,
				};
			})
			.filter(g => g.tabIds.length > 0));
	}

	private cascadePosition(): {x: number; y: number}
	{
		const count = this.floatingGroupsSignal().length;
		return {x: 90 + count * 30, y: 60 + count * 24};
	}

	private defsFor(ids: string[]): PanelDefinition[]
	{
		const registered = this.registeredSignal();
		return ids
			.map(id => registered.find(p => p.id === id))
			.filter((p): p is PanelDefinition => p !== undefined);
	}

	private setState(id: string, state: PanelRuntimeState): void
	{
		this.statesSignal.update(map => {
			const next = new Map(map);
			next.set(id, state);
			return next;
		});
	}

}
