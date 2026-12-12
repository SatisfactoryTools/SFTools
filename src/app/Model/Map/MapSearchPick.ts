import {MapSearchEntry} from '@src/Model/Map/MapSearchEntry';

export interface MapSearchPick
{
	readonly entry: MapSearchEntry;
	/** Ctrl or Cmd held: a resource joins the filter instead of replacing it. */
	readonly add: boolean;
}
