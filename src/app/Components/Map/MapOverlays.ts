import {computed, Injectable} from '@angular/core';
import {FactorySiteService} from '@src/Components/Map/FactorySiteService';
import {MapFolderPlans} from '@src/Components/Map/MapFolderPlans';
import {MapLocation} from '@src/Components/Map/MapLocation';
import {MapMarkerSource} from '@src/Components/Map/MapMarkerSource';
import {MapPlanSettingsService} from '@src/Components/Map/MapPlanSettingsService';
import {MapResourceAreaService} from '@src/Components/Map/MapResourceAreaService';
import {MapAreaOutline} from '@src/Model/Map/MapAreaOutline';
import {MapLayer} from '@src/Model/Map/MapLayer';
import {MapLayerCatalog} from '@src/Model/Map/MapLayerCatalog';
import {MapPin} from '@src/Model/Map/MapPin';
import {PlanManager} from '@src/Model/Planner/PlanManager';
import {PlanNameResolver} from '@src/Model/Planner/PlanNameResolver';

/** What the plans put over the map (resource areas, factory locations, the viability heatmap), and the layer list that switches them. */
@Injectable()
export class MapOverlays
{

	public static readonly AREA_COLOR = '#df691a';

	/** Spots of plans outside the folder being shown: there, but quiet. */
	private static readonly OTHER_SPOT_COLOR = '#9fb0c2';

	public readonly targetName = computed(() => this.planSettings.target()?.displayName(this.planNames) ?? null);

	public readonly sitesShown = computed(() => this.location.layers().isLayerOn('sites'));

	public readonly heatmap = computed(() => this.sitesShown() ? this.sites.result()?.overlay ?? null : null);

	public readonly spots = computed<[number, number][]>(() =>
		this.sitesShown() ? (this.sites.result()?.spots ?? []).map(spot => [spot.x, spot.y]) : []);

	/** Every outline, shown or not: the layer list and the search offer them either way. */
	public readonly allAreas = computed<MapAreaOutline[]>(() => {
		const outlines: MapAreaOutline[] = [];
		const area = this.resourceAreas.area();
		if (area !== null) {
			outlines.push({id: 'target', points: area.points, color: MapOverlays.AREA_COLOR, label: null, primary: true});
		}
		for (const plan of this.folderPlans.plans()) {
			if (plan.area !== null) {
				outlines.push({id: plan.id, points: plan.area, color: plan.color, label: plan.name, primary: false});
			}
		}
		return outlines;
	});

	public readonly areas = computed(() => this.location.layers().isLayerOn('area') ? this.allAreas() : []);

	/** Every factory spot of the user's plans and folders, so a new one can be placed with the others in view; only the target's own can be removed here. */
	public readonly allPins = computed<MapPin[]>(() => {
		const pins: MapPin[] = [];
		const target = this.planSettings.target();
		const targetId = target?.plan?.id ?? target?.folder?.id ?? null;
		const spot = this.planSettings.settings()?.factorySpot;
		if (target !== null && spot !== undefined) {
			pins.push({
				id: 'target', x: spot.x, y: spot.y, color: MapOverlays.AREA_COLOR,
				label: this.targetName()!,
				removable: this.planSettings.blocker() === null,
			});
		}
		const folderColors = new Map(this.folderPlans.plans().map(plan => [plan.id, plan.color]));
		for (const plan of this.planManager.plans()) {
			const planSpot = plan.settings.factorySpot;
			if (planSpot !== undefined && plan.id !== targetId) {
				pins.push({
					id: plan.id, x: planSpot.x, y: planSpot.y, color: folderColors.get(plan.id) ?? MapOverlays.OTHER_SPOT_COLOR,
					label: this.planNames.displayName(plan), removable: false,
				});
			}
		}
		for (const folder of this.planManager.folders()) {
			const folderSpot = folder.settings?.factorySpot;
			if (folderSpot !== undefined && folder.id !== targetId) {
				pins.push({id: folder.id, x: folderSpot.x, y: folderSpot.y, color: MapOverlays.OTHER_SPOT_COLOR, label: folder.name, removable: false});
			}
		}
		return pins;
	});

	public readonly pins = computed(() => this.location.layers().isLayerOn('spots') ? this.allPins() : []);

	public readonly layers = computed<MapLayer[]>(() => {
		const layers = [...this.markers.layers()];
		if (this.allAreas().length > 0) {
			layers.unshift(this.catalog.area(this.resourceAreas.summary()?.nodeCount ?? null));
		}
		if (this.sites.target() !== null) {
			layers.unshift(this.catalog.sites(this.sites.computing() || this.sites.status() === 'loading'));
		}
		if (this.allPins().length > 0) {
			layers.unshift(this.catalog.spots(this.allPins().length));
		}
		if (this.markers.takenCount() > 0) {
			layers.push(this.catalog.taken(this.markers.takenCount()));
		}
		if (this.markers.collectedCount() > 0) {
			layers.push(this.catalog.collected(this.markers.collectedCount()));
		}
		if (this.markers.playerMarkers().length > 0) {
			layers.push(this.catalog.players(this.markers.playerMarkers().length));
		}
		return layers;
	});

	public constructor(
		private readonly location: MapLocation,
		private readonly markers: MapMarkerSource,
		private readonly resourceAreas: MapResourceAreaService,
		private readonly sites: FactorySiteService,
		private readonly planSettings: MapPlanSettingsService,
		private readonly folderPlans: MapFolderPlans,
		private readonly planManager: PlanManager,
		private readonly planNames: PlanNameResolver,
		private readonly catalog: MapLayerCatalog,
	)
	{
	}

}
