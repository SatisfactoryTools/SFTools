import {computed, Injectable} from '@angular/core';
import {MapFocus} from '@src/Components/Map/MapFocus';
import {MapLocation} from '@src/Components/Map/MapLocation';
import {MapMarkerSource} from '@src/Components/Map/MapMarkerSource';
import {MapOverlays} from '@src/Components/Map/MapOverlays';
import {KeyedGroups} from '@src/Model/KeyedGroups';
import {MapSearchEntry} from '@src/Model/Map/MapSearchEntry';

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
			for (const category of categories) {
				entries.push({
					id: `category:${layer.id}:${category.key}`,
					label: category.label,
					detail: `${category.countText} on the map`,
					kind: layer.id === 'nodes' ? 'Resource' : 'Collectible',
					color: category.color,
					iconUrl: category.iconUrl,
					action: {type: 'category', layer: layer.id, ids: category.ids, groupKey: category.key},
				});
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

	public constructor(
		private readonly location: MapLocation,
		private readonly markers: MapMarkerSource,
		private readonly overlays: MapOverlays,
		private readonly focus: MapFocus,
	)
	{
	}

	public pick(entry: MapSearchEntry): void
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
		let state = this.location.layers().withLayer(action.layer, true).withShown(action.ids, true);
		if (action.layer === 'nodes' && state.isLayerOn('usedOnly')) {
			state = state.withLayer('usedOnly', false);
		}
		this.location.setLayers(state);
		const members = [...this.markers.nodeMarkers() ?? [], ...this.markers.collectibleMarkers() ?? []]
			.filter(marker => marker.layer === action.layer && marker.groupKey === action.groupKey);
		this.focus.zoomAndRing(members.map(marker => [marker.x, marker.y] as const));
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
