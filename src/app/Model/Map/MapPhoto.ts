import {MapBoundsSchema} from '@src/Model/API/Schema/Map/MapBoundsSchema';
import {MapPhotoSchema} from '@src/Model/API/Schema/Map/MapPhotoSchema';
import {MapPhotoTile} from '@src/Model/Map/MapPhotoTile';

/**
 * The photo map's tiles do not line up with the drawn map's (another origin and scale), so they are looked up by world
 * rectangle: whoever draws them places each tile by the world corners it covers.
 */
export class MapPhoto
{

	public readonly id: string;
	public readonly credit: string;
	public readonly creditUrl: string;
	public readonly world: MapBoundsSchema;

	private readonly schema: MapPhotoSchema;
	private readonly baseUrl: string;

	public constructor(schema: MapPhotoSchema, baseUrl: string)
	{
		this.id = schema.id;
		this.credit = schema.credit;
		this.creditUrl = schema.creditUrl;
		this.world = schema.world;
		this.schema = schema;
		this.baseUrl = baseUrl;
	}

	/** World centimetres per pixel of the deepest tiles. */
	public finestCmPerPixel(): number
	{
		return this.cmPerPixel(this.schema.maxZoom);
	}

	/** The shallowest level that still has a tile pixel for every screen pixel at this scale. */
	public levelFor(cmPerScreenPixel: number): number
	{
		const level = Math.ceil(Math.log2(this.schema.cmPerPixel / cmPerScreenPixel) - 1e-6);
		return Math.max(this.schema.minZoom, Math.min(this.schema.maxZoom, level));
	}

	public tiles(level: number, minX: number, minY: number, maxX: number, maxY: number): MapPhotoTile[]
	{
		const world = this.schema.world;
		const left = Math.max(minX, world.minX);
		const top = Math.max(minY, world.minY);
		const right = Math.min(maxX, world.maxX);
		const bottom = Math.min(maxY, world.maxY);
		if (left >= right || top >= bottom) {
			return [];
		}

		const span = this.cmPerPixel(level) * this.schema.tileSize;
		const originX = this.schema.originX;
		const originY = this.schema.originY;
		const tiles: MapPhotoTile[] = [];
		for (let tx = Math.floor((left - originX) / span); tx * span + originX < right; tx++) {
			for (let ty = Math.floor((top - originY) / span); ty * span + originY < bottom; ty++) {
				tiles.push({
					url: `${this.baseUrl}/tiles/${level}/${tx}/${ty}.${this.schema.format}`,
					minX: originX + tx * span,
					minY: originY + ty * span,
					maxX: originX + (tx + 1) * span,
					maxY: originY + (ty + 1) * span,
				});
			}
		}
		return tiles;
	}

	private cmPerPixel(level: number): number
	{
		return this.schema.cmPerPixel / Math.pow(2, level);
	}

}
