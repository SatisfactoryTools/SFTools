import {ChangeDetectionStrategy, Component, computed, effect, ElementRef, HostListener, OnDestroy, Optional, signal, untracked, ViewChild} from '@angular/core';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {faCaretDown, faCaretUp, faCircleNodes, faDrawPolygon, faFilter, faFolderTree, faImage, faIndustry, faLayerGroup, faRulerHorizontal, faXmark} from '@fortawesome/free-solid-svg-icons';
import {AppTooltipDirective} from '@src/Components/Common/AppTooltipDirective';
import {InfoNoteComponent} from '@src/Components/Common/InfoNoteComponent';
import {FactorySiteService} from '@src/Components/Map/FactorySiteService';
import {MapAreaComponent} from '@src/Components/Map/MapAreaComponent';
import {MapExportComponent} from '@src/Components/Map/MapExportComponent';
import {MapFactorySiteComponent} from '@src/Components/Map/MapFactorySiteComponent';
import {MapFolderPlans} from '@src/Components/Map/MapFolderPlans';
import {MapFocus} from '@src/Components/Map/MapFocus';
import {MapFolderPlansComponent} from '@src/Components/Map/MapFolderPlansComponent';
import {MapGameComponent} from '@src/Components/Map/MapGameComponent';
import {MapLayersComponent} from '@src/Components/Map/MapLayersComponent';
import {MapLocation} from '@src/Components/Map/MapLocation';
import {MapMarkerFacts} from '@src/Components/Map/MapMarkerFacts';
import {MapMarkerSource} from '@src/Components/Map/MapMarkerSource';
import {MapOverlayLayout} from '@src/Components/Map/MapOverlayLayout';
import {MapOverlays} from '@src/Components/Map/MapOverlays';
import {MapPanelRequests} from '@src/Components/Map/MapPanelRequests';
import {MapPlanDock} from '@src/Components/Map/MapPlanDock';
import {MapPlanSettingsService} from '@src/Components/Map/MapPlanSettingsService';
import {MapPointTool} from '@src/Components/Map/MapPointTool';
import {MapResourceAreaService} from '@src/Components/Map/MapResourceAreaService';
import {MapSearch} from '@src/Components/Map/MapSearch';
import {MapSearchComponent} from '@src/Components/Map/MapSearchComponent';
import {MapSiteCardComponent} from '@src/Components/Map/MapSiteCardComponent';
import {MapTargetSource} from '@src/Components/Map/MapTargetSource';
import {MapUsedResources} from '@src/Components/Map/MapUsedResources';
import {MapViewComponent} from '@src/Components/Map/MapViewComponent';
import {LoadFromSaveDialogComponent} from '@src/Components/Planner/Panels/Calculator/LoadFromSaveDialogComponent';
import {PlanTreeIconComponent} from '@src/Components/Planner/Panels/Plans/PlanTreeIconComponent';
import {FileDownloader} from '@src/Model/Export/FileDownloader';
import {GameEditor} from '@src/Model/Game/GameEditor';
import {GameLabels} from '@src/Model/Game/GameLabels';
import {GameManager} from '@src/Model/Game/GameManager';
import {PendingGameImport} from '@src/Model/Game/PendingGameImport';
import {VersionManager} from '@src/Model/Data/VersionManager';
import {WorldSettingsLabels} from '@src/Model/Data/WorldSettingsLabels';
import {WorldNodesManager} from '@src/Model/Map/WorldNodesManager';
import {HotkeyService} from '@src/Model/Hotkeys/HotkeyService';
import {FactorySiteExplanation} from '@src/Model/Map/FactorySite/FactorySiteExplanation';
import {FactorySiteSpot} from '@src/Model/Map/FactorySite/FactorySiteSpot';
import {MapBackgroundManager} from '@src/Model/Map/MapBackgroundManager';
import {MapCoordinateFormatter} from '@src/Model/Map/MapCoordinateFormatter';
import {MapDistanceFormatter} from '@src/Model/Map/MapDistanceFormatter';
import {MapExportRequest} from '@src/Model/Map/MapExportRequest';
import {MapFolderPlan} from '@src/Model/Map/MapFolderPlan';
import {MapImageExporter} from '@src/Model/Map/MapImageExporter';
import {MapLayerState} from '@src/Model/Map/MapLayerState';
import {MapMarkToggle} from '@src/Model/Map/MapMarkToggle';
import {MapPathLength} from '@src/Model/Map/MapPathLength';
import {MapSiteFocus} from '@src/Model/Map/MapSiteFocus';
import {MapView} from '@src/Model/Map/MapView';
import {NotificationService} from '@src/Model/NotificationService';
import {PlanIconResolver} from '@src/Model/Planner/PlanIconResolver';
import {PlanSettings} from '@src/Model/Planner/PlanSettings';
import {SettingsManager} from '@src/Model/Settings/SettingsManager';

/**
 * Game tools (search, layers, measuring, export, the save) sit top-left and act on the game, for every plan;
 * the plan dock bottom-right holds what is saved to the plan or folder the map is for.
 */
@Component({
	selector: 'world-map',
	templateUrl: './WorldMapComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	providers: [MapMarkerSource, MapPlanSettingsService, MapPlanDock, MapResourceAreaService, FactorySiteService, MapUsedResources, MapFolderPlans, MapOverlays, MapSearch, MapFocus, MapMarkerFacts],
	imports: [
		FaIconComponent, AppTooltipDirective, InfoNoteComponent, MapAreaComponent, MapExportComponent, MapFactorySiteComponent,
		MapFolderPlansComponent, MapGameComponent, MapLayersComponent, MapSearchComponent, MapSiteCardComponent, MapViewComponent, LoadFromSaveDialogComponent,
		PlanTreeIconComponent,
	],
	styles: `
		:host {
			display: flex;
			flex-direction: column;
			position: relative;
			container: world-map / inline-size;
		}
		map-view {
			flex: 1;
			min-height: 0;
		}
		/* Right of Leaflet's zoom buttons, above its panes and controls (z-index up to 1000). */
		.map-game-bar {
			position: absolute;
			top: 10px;
			left: 52px;
			right: 10px;
			display: flex;
			flex-wrap: wrap;
			align-items: flex-start;
			gap: 6px;
			z-index: 1002;
			pointer-events: none;
		}
		/* Projected buttons (the panel's pop-out) do not get this component's style scope: the wrapper passes pointer events on to them. */
		.map-game-bar > *, .map-game-extra {
			pointer-events: auto;
		}
		.map-game-extra {
			display: contents;
		}
		.map-filter-chip {
			display: inline-flex;
			align-items: center;
			gap: 6px;
			max-width: 260px;
			height: 31px;
			padding: 0 6px 0 10px;
			font-size: 0.875rem;
			background: #df691a;
			color: #fff;
		}
		/* Sized by the map, not the window: a panel docked to one side is much narrower. */
		/* Between the measured top bar and bottom strip (MapOverlayLayout), so it never covers either. */
		.map-game-panel {
			position: absolute;
			top: calc(var(--overlay-top, 42px) + 6px);
			left: 52px;
			max-width: calc(100% - 62px);
			max-height: calc(100% - var(--overlay-top, 42px) - 6px - max(var(--overlay-bottom, 0px) + 6px, 10px));
			display: flex;
			z-index: 1001;
		}
		.map-game-panel > * {
			max-height: 100%;
			max-width: 100%;
		}
		.map-plan-dock {
			position: absolute;
			right: 10px;
			bottom: 10px;
			top: calc(var(--overlay-top, 42px) + 6px);
			display: flex;
			flex-direction: column;
			justify-content: flex-end;
			align-items: flex-end;
			gap: 8px;
			max-width: calc(100% - 20px);
			z-index: 1001;
			pointer-events: none;
		}
		.map-plan-dock > * {
			pointer-events: auto;
			max-width: 100%;
			min-height: 0;
			flex-shrink: 1;
		}
		map-site-card {
			width: 300px;
		}
		.map-plan-toggle {
			flex: none !important;
			align-self: flex-end;
		}
		.map-plan-strip {
			flex: none !important;
			display: flex;
			flex-direction: column;
			gap: 6px;
			padding: 6px;
			background: rgba(20, 24, 36, 0.92);
			border: 1px solid #34475a;
		}
		.strip-label {
			display: flex;
			align-items: center;
			gap: 6px;
			min-width: 0;
			font-size: 0.875rem;
		}
		.strip-kind {
			font-size: 0.6875rem;
			text-transform: uppercase;
			letter-spacing: 0.04em;
		}
		.strip-tools {
			display: flex;
			flex-wrap: wrap;
			align-items: center;
			gap: 6px;
		}
		.map-draw-bar {
			position: absolute;
			left: 50%;
			bottom: 16px;
			transform: translateX(-50%);
			width: max-content;
			max-width: calc(100% - 20px);
			background: var(--bs-body-bg);
			border: 1px solid #34475a;
			z-index: 1001;
		}
		@container world-map (max-width: 560px) {
			.map-plan-dock {
				left: 10px;
				align-items: stretch;
			}
			/* Stretched across the bottom edge, it leaves the photo's credit a line of its own below. */
			.map-plan-dock.above-credit {
				bottom: 24px;
			}
			map-site-card {
				width: auto;
			}
			map-search {
				width: 100%;
				order: 9;
			}
		}
	`,
})
export class WorldMapComponent implements OnDestroy
{

	public readonly faCaretDown = faCaretDown;
	public readonly faCaretUp = faCaretUp;
	public readonly faImage = faImage;
	public readonly faDrawPolygon = faDrawPolygon;
	public readonly faFilter = faFilter;
	public readonly faCircleNodes = faCircleNodes;
	public readonly faFolderTree = faFolderTree;
	public readonly faIndustry = faIndustry;
	public readonly faLayerGroup = faLayerGroup;
	public readonly faRulerHorizontal = faRulerHorizontal;
	public readonly faXmark = faXmark;

	@ViewChild(MapViewComponent) private view: MapViewComponent | undefined;

	@ViewChild('gameBar') private set gameBar(ref: ElementRef<HTMLElement> | undefined)
	{
		this.layout.watch('gameBar', 'top', ref?.nativeElement ?? null);
	}

	@ViewChild('planStrip') private set planStrip(ref: ElementRef<HTMLElement> | undefined)
	{
		this.layout.watch('planStrip', 'bottom', ref?.nativeElement ?? null);
	}

	@ViewChild('drawBar') private set drawBar(ref: ElementRef<HTMLElement> | undefined)
	{
		this.layout.watch('drawBar', 'bottom', ref?.nativeElement ?? null);
	}

	private readonly layout: MapOverlayLayout;

	/** Corners of the resource area being drawn. */
	public readonly draw: MapPointTool;

	/** The line being measured; it stays on the map after it is finished, until cleared. */
	public readonly measure: MapPointTool;

	private readonly saveDialogSignal = signal<{name: string | null} | null>(null);
	public readonly saveDialog = this.saveDialogSignal.asReadonly();

	private readonly sidePanelSignal = signal<'layers' | 'export' | null>(null);
	public readonly sidePanel = this.sidePanelSignal.asReadonly();

	private readonly planPanelSignal = signal<'area' | 'site' | 'plans' | null>(null);
	public readonly planPanel = this.planPanelSignal.asReadonly();

	public readonly measureText = computed(() => {
		return this.distances.format(MapPathLength.cumulative(this.measure.points() ?? []).at(-1) ?? 0);
	});

	private readonly exportingSignal = signal(false);
	public readonly exporting = this.exportingSignal.asReadonly();

	/** Drawing and measuring take the bottom of the map for their own bar. */
	public readonly busyDrawing = computed(() => this.draw.editing() || this.measure.editing());

	public readonly photo = computed(() => this.location.layers().drawn ? null : this.backgrounds.photo());

	// Any click on the map would otherwise open a site card while the player is just looking around.
	public readonly siteClicks = computed(() => this.planPanelSignal() === 'site' && this.overlays.heatmap() !== null && !this.busyDrawing());

	private readonly sitePointSignal = signal<[number, number] | null>(null);

	/** Rebuilt when the heatmap is: changed options change which nodes the spot would use. */
	public readonly siteExplanation = computed<FactorySiteExplanation | null>(() => {
		const spot = this.planSettings.settings()?.factorySpot;
		// The open panel falls back to the saved spot, so clearing another pick goes back to it.
		const point = this.sitePointSignal() ?? (this.planPanelSignal() === 'site' && spot !== undefined ? [spot.x, spot.y] : null);
		if (point === null || this.overlays.heatmap() === null || this.busyDrawing()) {
			return null;
		}
		this.sites.result();
		return this.sites.explain(point[0], point[1]);
	});

	public readonly spotLinks = computed(() => this.location.layers().isLayerOn('spotLinks'));

	public readonly spotLinksAvailable = computed(() => this.planSettings.settings()?.factorySpot !== undefined);

	public readonly spotLinksLabel = computed(() => {
		if (!this.spotLinksAvailable()) {
			return 'Pick the factory\'s location first: open Location viability and click on the map';
		}
		return this.spotLinks() ? 'Hide the links to the closest nodes' : 'Show the links from the factory to its closest nodes';
	});

	/** An open site card shows its own links; the saved spot's would only cross them. */
	public readonly siteFocus = computed<MapSiteFocus | null>(() => {
		const explanation = this.siteExplanation() ?? this.spotExplanation();
		return explanation === null ? null : this.sites.focus(explanation);
	});

	private readonly spotExplanation = computed<FactorySiteExplanation | null>(() => {
		const spot = this.planSettings.settings()?.factorySpot;
		return this.spotLinks() && spot !== undefined && !this.busyDrawing() ? this.sites.explain(spot.x, spot.y) : null;
	});

	public readonly explanationSaved = computed(() => {
		const explanation = this.siteExplanation();
		const spot = this.planSettings.settings()?.factorySpot;
		return explanation !== null && spot !== undefined && Math.round(explanation.x) === spot.x && Math.round(explanation.y) === spot.y;
	});

	/** With nothing to show, the button would only explain why it cannot draw. */
	public readonly areaButtonDisabled = computed(() => this.areas.area() === null && this.areas.blocker() !== null);

	public readonly areaButtonLabel = computed(() => {
		if (this.areas.area() !== null) {
			return 'Resource area';
		}
		return this.areas.blocker() ?? 'Draw an area to set the resource limits';
	});

	public readonly usedOnly = computed(() => this.location.layers().isLayerOn('usedOnly'));

	public readonly usedAvailable = computed(() => this.used.usedKeys() !== null);

	public readonly usedLabel = computed(() => {
		if (!this.usedAvailable()) {
			return this.planSettings.target() === null ? 'Open a plan first' : 'Calculate the plan first: then the map knows what it mines';
		}
		return this.usedOnly() ? 'Show every resource again' : 'Show only the resources the plan mines';
	});

	public readonly targetIconHash = computed(() => {
		const plan = this.planSettings.target()?.plan ?? null;
		return plan === null ? null : this.planIcons.iconHash(plan);
	});

	public readonly isFolder = computed(() => this.planSettings.target()?.folder != null);

	public readonly coordinates = computed(() => new MapCoordinateFormatter(this.settings.map().coordinates));

	public readonly gameName = computed(() => {
		const game = this.games.activeGame();
		return game === null ? null : this.gameLabels.name(game);
	});

	private readonly distances = new MapDistanceFormatter();

	public constructor(
		public readonly backgrounds: MapBackgroundManager,
		public readonly location: MapLocation,
		public readonly markers: MapMarkerSource,
		public readonly areas: MapResourceAreaService,
		public readonly overlays: MapOverlays,
		public readonly search: MapSearch,
		public readonly mapFocus: MapFocus,
		public readonly sites: FactorySiteService,
		public readonly planSettings: MapPlanSettingsService,
		public readonly dock: MapPlanDock,
		public readonly targets: MapTargetSource,
		private readonly used: MapUsedResources,
		private readonly planIcons: PlanIconResolver,
		private readonly notifications: NotificationService,
		public readonly games: GameManager,
		private readonly gameEditor: GameEditor,
		private readonly gameLabels: GameLabels,
		private readonly exporter: MapImageExporter,
		private readonly downloader: FileDownloader,
		private readonly settings: SettingsManager,
		hotkeys: HotkeyService,
		host: ElementRef<HTMLElement>,
		pendingGames: PendingGameImport,
		versionManager: VersionManager,
		worldNodes: WorldNodesManager,
		@Optional() requests: MapPanelRequests | null,
	)
	{
		this.layout = new MapOverlayLayout(host.nativeElement);
		// A save read in a version with another world, brought here to the version that has its world.
		effect(() => {
			const pending = pendingGames.pending();
			const version = versionManager.activeVersion();
			const world = worldNodes.world();
			if (pending === null || version === null || world === null || version.id === pending.fromVersionId || !this.games.loaded()) {
				return;
			}
			untracked(() => {
				pendingGames.clear();
				if (pending.save.world === null || !WorldSettingsLabels.same(pending.save.world, world)) {
					return;
				}
				const continued = this.games.gameOfSave(pending.save.saveIdentifier);
				this.gameEditor.importSave(pending.save, continued, continued !== null ? 'update' : 'replace');
				this.notifications.showSuccess(pending.save.sessionName ? `Loaded your game "${pending.save.sessionName}" from the save file.` : 'Loaded your game from the save file.');
			});
		});
		this.draw = new MapPointTool(hotkeys, 3);
		this.measure = new MapPointTool(hotkeys, 2);
		effect(() => this.sites.setActive(this.overlays.sitesShown() || this.planPanelSignal() === 'site'));

		if (requests !== null) {
			effect(() => {
				const request = requests.pending();
				if (request === null || this.backgrounds.state() !== 'ready') {
					return;
				}
				untracked(() => {
					requests.clear();
					if (request === 'save') {
						this.openSaveDialog();
						return;
					}
					this.dock.show();
					if (request === 'draw') {
						this.startDrawing();
					} else if (request === 'sites') {
						this.setPlanPanel('site');
						this.showSites();
					} else {
						this.showArea();
					}
				});
			});
		}
	}

	// Document-wide: the map container only has focus after a click on it, and Leaflet takes the arrow keys there.
	@HostListener('document:keydown', ['$event'])
	public onKeyDown(event: KeyboardEvent): void
	{
		const handled = this.draw.editing()
			? this.draw.handleKey(event.key, () => this.finishDrawing())
			: this.measure.editing() && this.measure.handleKey(event.key, () => this.finishMeasuring());
		if (handled) {
			event.preventDefault();
			event.stopPropagation();
		}
	}

	public onViewChange(view: MapView): void
	{
		this.location.setView(view);
	}

	public onLayersChange(state: MapLayerState): void
	{
		this.location.setLayers(state);
	}

	public toggleSidePanel(panel: 'layers' | 'export'): void
	{
		this.sidePanelSignal.update(current => current === panel ? null : panel);
	}

	public togglePlanPanel(panel: 'area' | 'site' | 'plans'): void
	{
		this.setPlanPanel(this.planPanelSignal() === panel ? null : panel);
	}

	/** Escape also means "back to the planner" on the map page: closing a panel must use it up. */
	public onEscape(event: Event): void
	{
		if (this.sidePanelSignal() !== null) {
			this.sidePanelSignal.set(null);
		} else if (this.sitePointSignal() !== null) {
			this.closeSite();
		} else if (this.planPanelSignal() !== null) {
			this.setPlanPanel(null);
		} else if (this.measure.points() !== null) {
			this.measure.stop();
		} else {
			return;
		}
		event.stopPropagation();
	}

	public closeSidePanel(): void
	{
		this.sidePanelSignal.set(null);
	}

	public hideDock(): void
	{
		this.setPlanPanel(null);
		this.dock.hide();
	}

	public closePlanPanel(): void
	{
		this.setPlanPanel(null);
	}

	public onAreaButton(): void
	{
		if (this.draw.editing()) {
			this.draw.stop();
		} else if (this.areas.area() === null) {
			this.startDrawing();
		} else {
			this.togglePlanPanel('area');
		}
	}

	public onSiteButton(): void
	{
		if (this.planPanelSignal() === 'site') {
			this.setPlanPanel(null);
		} else {
			this.setPlanPanel('site');
			this.showSites();
		}
	}

	/** Just the layer: a settings panel would cover most of a small map. */
	public showSites(): void
	{
		this.location.showLayers(['sites']);
	}

	public toggleSpotLinks(): void
	{
		if (this.spotLinksAvailable() || this.spotLinks()) {
			this.location.setLayers(this.location.layers().withLayer('spotLinks', !this.spotLinks()));
		}
	}

	public toggleUsedOnly(): void
	{
		if (this.usedAvailable() || this.usedOnly()) {
			this.location.setLayers(this.location.layers().withLayer('usedOnly', !this.usedOnly()));
		}
	}

	public onMarkToggle(toggle: MapMarkToggle): void
	{
		if (toggle.kind === 'taken') {
			this.gameEditor.setTaken(toggle.id, toggle.on);
		} else {
			this.games.setCollected(toggle.id, toggle.on);
		}
	}

	public openSaveDialog(): void
	{
		this.saveDialogSignal.set({name: this.overlays.targetName()});
	}

	/** The unlocks go to the plan as it is now: loading the map's part may have just counted its area again. */
	public applySave(patch: Partial<PlanSettings> | null): void
	{
		const dialog = this.saveDialogSignal();
		this.saveDialogSignal.set(null);
		if (dialog === null) {
			return;
		}
		if (patch !== null && dialog.name !== null && this.planSettings.update(settings => ({...settings, ...patch}), false)) {
			this.notifications.showSuccess(`Loaded the save file, and its unlocks into "${dialog.name}".`);
		} else {
			this.notifications.showSuccess('Loaded your game from the save file.');
		}
	}

	public closeSaveDialog(): void
	{
		this.saveDialogSignal.set(null);
	}

	public onSiteClick(point: [number, number]): void
	{
		this.sitePointSignal.set(point);
	}

	public closeSite(): void
	{
		this.sitePointSignal.set(null);
	}

	public useSpot(): void
	{
		const explanation = this.siteExplanation();
		if (explanation === null) {
			return;
		}
		const spot = {x: Math.round(explanation.x), y: Math.round(explanation.y)};
		if (this.planSettings.update(settings => ({...settings, factorySpot: spot}), false)) {
			this.location.showLayers(['spots']);
		}
	}

	public removePin(id: string): void
	{
		if (id === 'target') {
			this.planSettings.update(settings => ({...settings, factorySpot: undefined}), false);
		}
	}

	/** Zooms out far enough to show every node the spot would use. */
	public showSpot(spot: FactorySiteSpot): void
	{
		this.sitePointSignal.set([spot.x, spot.y]);
		const focus = this.siteFocus();
		this.mapFocus.zoomTo([[spot.x, spot.y], ...(focus?.lines ?? []).map(line => [line.x, line.y] as const)]);
	}

	public focusFolderPlan(plan: MapFolderPlan): void
	{
		const points: [number, number][] = plan.area !== null ? plan.area.map(([x, y]) => [x, y]) : [];
		if (plan.spot !== null) {
			points.push([plan.spot.x, plan.spot.y]);
		}
		this.location.showLayers(['area', 'spots']);
		this.mapFocus.zoomTo(points);
	}

	public startMeasuring(): void
	{
		if (this.measure.editing()) {
			this.measure.stop();
			return;
		}
		this.draw.stop();
		this.measure.start();
	}

	/** Too few points to measure anything clear the line. */
	public finishMeasuring(): void
	{
		if (this.measure.finish() === null) {
			this.measure.stop();
		}
	}

	public async exportImage(options: MapExportRequest): Promise<void>
	{
		const background = this.backgrounds.background();
		const bounds = options.scope === 'view'
			? this.view?.visibleImageBounds() ?? null
			: (background === null ? null : [0, 0, background.size, background.size] as [number, number, number, number]);
		if (background === null || bounds === null) {
			return;
		}
		const photo = this.photo();
		this.exportingSignal.set(true);
		try {
			const blob = await this.exporter.export(
				background, photo, {bounds, width: options.width, legend: options.legend, credit: options.credit && photo !== null ? `${photo.credit} (${new URL(photo.creditUrl).host})` : null},
				this.markers.visibleMarkers(), this.overlays.areas(), this.overlays.pins(), this.overlays.heatmap(),
			);
			const name = this.overlays.targetName() ?? (this.games.activeGame()?.sessionName || 'Map');
			await this.downloader.download(blob, this.downloader.safeName(`${name} map`, 'png', 'Map'));
		} catch (error) {
			this.notifications.show(error instanceof Error ? error.message : 'The picture could not be made.');
		} finally {
			this.exportingSignal.set(false);
		}
	}

	public viewWidth(): number
	{
		return this.view?.viewWidth() ?? 1000;
	}

	public startDrawing(): void
	{
		if (this.areas.blocker() !== null) {
			return;
		}
		this.measure.stop();
		this.setPlanPanel(null);
		this.draw.start();
	}

	/** An outline needs three corners: before that, finishing keeps drawing. */
	public finishDrawing(): void
	{
		const points = this.draw.finish();
		if (points === null) {
			return;
		}
		this.draw.stop();
		if (this.areas.draw(points)) {
			// The area is a layer: hidden, the result would be invisible.
			this.location.showLayers(['area']);
			this.setPlanPanel('area');
		}
	}

	public showArea(): void
	{
		const area = this.areas.area();
		if (area === null) {
			return;
		}
		this.location.showLayers(['area']);
		this.mapFocus.zoomTo(area.points);
	}

	public ngOnDestroy(): void
	{
		this.layout.destroy();
		this.draw.stop();
		this.measure.stop();
	}

	private setPlanPanel(panel: 'area' | 'site' | 'plans' | null): void
	{
		// The panel shows the picked location: closing it would otherwise pop that out as a card of its own.
		if (this.planPanelSignal() === 'site' && panel !== 'site') {
			this.sitePointSignal.set(null);
		}
		this.planPanelSignal.set(panel);
	}

}
