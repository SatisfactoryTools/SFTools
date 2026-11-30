import {MapBoundsSchema} from '@src/Model/API/Schema/Map/MapBoundsSchema';

/** A top-down photo of the world on a power-of-two tile grid laid over world centimetres. */
export interface MapPhotoSchema
{
	id: string;
	format: string;
	tileSize: number;
	minZoom: number;
	maxZoom: number;
	/** World X/Y of the grid's top-left corner, at every zoom. */
	originX: number;
	originY: number;
	/** At zoom 0; each level halves it. */
	cmPerPixel: number;
	/** Where the picture has content; no tiles outside it. */
	world: MapBoundsSchema;
	description: string;
	credit: string;
	creditUrl: string;
}
