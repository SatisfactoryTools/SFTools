import {computed, Injectable, signal} from '@angular/core';
import {MapFocus} from '@src/Components/Map/MapFocus';
import {MapLocation} from '@src/Components/Map/MapLocation';
import {MapMarkerSource} from '@src/Components/Map/MapMarkerSource';
import {MapOverlays} from '@src/Components/Map/MapOverlays';
import {KeyedGroups} from '@src/Model/KeyedGroups';
import {MapLayerCatalog} from '@src/Model/Map/MapLayerCatalog';
import {MapLayerId} from '@src/Model/Map/MapLayerId';
import {MapLayerState} from '@src/Model/Map/MapLayerState';
import {MapSearchEntry} from '@src/Model/Map/MapSearchEntry';
import {MapSearchFilter} from '@src/Model/Map/MapSearchFilter';
import {MapSearchPick} from '@src/Model/Map/MapSearchPick';

/** What the map's search box can find, and what picking a result does. */
@Injectable()
export class MapSearch
{

	public readonly entries = computed<MapSearchEntry[]>(() => {
		const entries: MapSearchEntry[] = [];
		for (const layer of this.markers.layers()) {
			const categories = layer.groups.flatMap(group => group.categories);
			if (categories.length === 0 && layer.id !== 'nodes') {
				entries.push({id: `layer:${layer.id}`, label: layer.label, detail: 'Turn on the layer', kind: 'Layer', color: null, iconUrl: null, action: {type: 'layer', layer: layer.id}});
			}
			for (const group of layer.groups) {
				const aliases = [group.label, layer.label, MapSearch.LAYER_ALIASES[layer.id] ?? ''].join(' ');
				for (const category of group.categories) {
					entries.push({
						id: `category:${layer.id}:${category.key}`,
						label: category.label,
						detail: `${category.countText} on the map`,
						kind: layer.id === 'nodes' ? 'Resource' : 'Collectible',
						color: category.color,
						iconUrl: category.iconUrl,
						action: {type: 'category', layer: layer.id, ids: category.ids, groupKey: category.key},
						aliases: `${aliases} ${MapSearch.CATEGORY_ALIASES[category.label] ?? ''}`,
					});
					if (layer.id === 'nodes') {
						entries.push(...category.purities.map(purity => ({
							id: `purity:${purity.id}`,
							label: `${purity.label} ${category.label}`,
							detail: `${purity.count} on the map`,
							kind: 'Resource',
							color: category.color,
							iconUrl: category.iconUrl,
							action: {type: 'category' as const, layer: layer.id, ids: [purity.id], groupKey: category.key},
							aliases,
							purityOnly: true,
						})));
					}
				}
			}
		}
		entries.push(...this.itemEntries());
		this.markers.playerMarkers().forEach(player => entries.push({
			id: `player:${player.id}`, label: player.title, detail: 'Where the player was in the save', kind: 'Player', color: player.color, iconUrl: null,
			action: {type: 'points', points: [[player.x, player.y]]},
		}));
		for (const pin of this.overlays.allPins()) {
			entries.push({id: `pin:${pin.id}`, label: pin.label, detail: 'Factory location', kind: 'Plan', color: pin.color, iconUrl: null, action: {type: 'points', points: [[pin.x, pin.y]]}});
		}
		for (const area of this.overlays.allAreas()) {
			const label = area.label ?? this.overlays.targetName() ?? 'Resource area';
			entries.push({id: `area:${area.id}`, label, detail: 'Resource area', kind: 'Plan', color: area.color, iconUrl: null, action: {type: 'points', points: [...area.points]}});
		}
		return entries;
	});

	/** Words people search by that the layer and group names don't contain. */
	private static readonly LAYER_ALIASES: Partial<Record<MapLayerId, string>> = {
		nodes: 'node ore resource deposit',
		slugs: 'power slug shard',
		artifacts: 'alien artifact',
		drives: 'hard drive crash site',
		plants: 'food health',
		creatures: 'enemy animal monster spawn',
	};

	/** By category name: what players call it. */
	private static readonly CATEGORY_ALIASES: Record<string, string> = {
		'Bacon Agaric': 'mushroom',
		'Paleberry': 'berry',
		'Geysers': 'geothermal',
		'Crude Oil': 'well',
		'Water': 'well',
		'Nitrogen Gas': 'well',
	};

	/** Layers that hold markers: a pick shows only its own among them. */
	private static readonly MARKER_LAYERS: ReadonlyArray<MapLayerId> = ['nodes', ...MapLayerCatalog.COLLECTIBLE_LAYERS];

	private readonly filterSignal = signal<MapSearchFilter | null>(null);

	/** Shown while the layers are still what the pick made them: changing them by hand makes them the player's own. */
	public readonly filter = computed<MapSearchFilter | null>(() => {
		const filter = this.filterSignal();
		return filter !== null && filter.applied.equals(this.location.layers()) ? filter : null;
	});

	public constructor(
		private readonly location: MapLocation,
		private readonly markers: MapMarkerSource,
		private readonly overlays: MapOverlays,
		private readonly focus: MapFocus,
	)
	{
	}

	public pick({entry, add}: MapSearchPick): void
	{
		const action = entry.action;
		if (action.type === 'layer') {
			this.location.showLayers([action.layer]);
			this.focus.clearHighlight();
			return;
		}
		if (action.type === 'markers') {
			this.location.showLayers([action.layer]);
		}
		if (action.type === 'points' || action.type === 'markers') {
			this.focus.zoomAndRing(action.points);
			return;
		}

		const current = this.filter();
		const adding = add && current !== null;
		let state = adding ? current.applied : this.location.layers();
		if (!adding) {
			for (const layer of MapSearch.MARKER_LAYERS) {
				state = state.withLayer(layer, false);
			}
			const all = this.markers.layers()
				.filter(layer => layer.id === action.layer)
				.flatMap(layer => layer.groups.flatMap(group => group.categories.flatMap(category => category.ids)));
			state = state.withShown(all, false);
		}
		state = state.withLayer(action.layer, true).withShown(action.ids, true);
		if (action.layer === 'nodes' && state.isLayerOn('usedOnly')) {
			state = state.withLayer('usedOnly', false);
		}
		this.filterSignal.set({
			labels: adding ? [...current.labels.filter(label => label !== entry.label), entry.label] : [entry.label],
			before: adding ? current.before : this.location.layers(),
			applied: state,
		});
		this.location.setLayers(state, false);

		const keys = new Set(adding ? [action.groupKey, ...this.filteredKeys(current.applied)] : [action.groupKey]);
		const members = [...this.markers.nodeMarkers() ?? [], ...this.markers.collectibleMarkers() ?? []]
			.filter(marker => marker.groupKey !== null && keys.has(marker.groupKey) && state.isLayerOn(marker.layer) && marker.categories.every(category => state.isShown(category)));
		this.focus.zoomAndRing(members.map(marker => [marker.x, marker.y] as const));
	}

	/** Back to the layers from before the pick. */
	public clearFilter(): void
	{
		const filter = this.filter();
		this.filterSignal.set(null);
		if (filter !== null) {
			this.location.setLayers(filter.before);
			this.focus.clearHighlight();
		}
	}

	private filteredKeys(state: MapLayerState): string[]
	{
		return this.markers.layers()
			.filter(layer => state.isLayerOn(layer.id))
			.flatMap(layer => layer.groups.flatMap(group => group.categories))
			.filter(category => state.shownState(category.ids) !== 'none')
			.map(category => category.key);
	}

	/** Items on the ground share one category, so each item they hold gets its own entry. */
	private itemEntries(): MapSearchEntry[]
	{
		const items = KeyedGroups.group(this.markers.collectibleMarkers() ?? [], marker => marker.groupKey !== null ? null : `${marker.layer}:${marker.title}`);
		return [...items.entries()].map(([key, members]) => {
			const left = members.filter(marker => !marker.collected).length;
			const count = left === members.length ? `${members.length}` : `${left} / ${members.length}`;
			return {
				id: `item:${key}`,
				label: members[0].title,
				detail: `${count} ${members.length === 1 ? 'place' : 'places'} on the ground`,
				kind: 'Item',
				color: members[0].color,
				iconUrl: members[0].iconUrl,
				action: {type: 'markers', layer: members[0].layer, points: members.map(marker => [marker.x, marker.y] as const)},
			};
		});
	}

}
