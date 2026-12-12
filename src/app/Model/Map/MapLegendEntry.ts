import {MapMarkerShape} from '@src/Model/Map/MapMarkerShape';

/** A row of an exported picture's legend. `badge` draws the tick of taken and collected things, `pin` a factory location, `area` an outline. */
export interface MapLegendEntry
{
	readonly label: string;
	readonly color: string;
	readonly mark: MapMarkerShape | 'badge' | 'pin' | 'player' | 'area';
}
