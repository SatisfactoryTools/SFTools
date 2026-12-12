import {MapLayerState} from '@src/Model/Map/MapLayerState';

/** Layers narrowed down by a search pick, and what they were before it. */
export interface MapSearchFilter
{
	readonly labels: ReadonlyArray<string>;
	readonly before: MapLayerState;
	readonly applied: MapLayerState;
}
