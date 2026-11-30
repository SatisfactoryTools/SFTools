import type * as Leaflet from 'leaflet';
import {MapBackground} from '@src/Model/Map/MapBackground';
import {MapPhoto} from '@src/Model/Map/MapPhoto';

/**
 * The photo's tiles sit on their own grid (another origin, and a scale that is not a power of two away from the drawn
 * map's), so each of Leaflet's tiles is a clipped box holding the photo tiles it overlaps, placed by their world corners.
 */
export class MapPhotoLayer
{

	/** CRS pixels at the tile's own zoom; larger than the photo's 512 px tiles drawn on screen, so a box holds a few. */
	private static readonly TILE_SIZE = 512;

	private readonly layerClass: new (options: Leaflet.GridLayerOptions) => Leaflet.GridLayer;

	public constructor(
		leaflet: typeof Leaflet,
		private readonly background: MapBackground,
		private readonly photo: MapPhoto,
	)
	{
		const layer = this;
		this.layerClass = (leaflet.GridLayer as unknown as {extend(members: object): MapPhotoLayer['layerClass']}).extend({
			createTile(coords: Leaflet.Coords, done: Leaflet.DoneCallback): HTMLElement
			{
				return layer.createTile(coords, done);
			},
		});
	}

	public create(bounds: Leaflet.LatLngBounds, maxZoom: number, minZoom: number): Leaflet.GridLayer
	{
		const attribution = `Photo by <a href="${this.photo.creditUrl}" target="_blank" rel="noopener">${this.photo.credit}</a>`;
		return new this.layerClass({
			tileSize: MapPhotoLayer.TILE_SIZE,
			minZoom,
			maxZoom,
			noWrap: true,
			bounds,
			className: 'map-photo',
			attribution,
			keepBuffer: 1,
		});
	}

	private createTile(coords: Leaflet.Coords, done: Leaflet.DoneCallback): HTMLElement
	{
		const box = document.createElement('div');
		const size = MapPhotoLayer.TILE_SIZE;
		// Image pixels of the drawn map (its deepest zoom) per CRS pixel at this tile's zoom.
		const factor = Math.pow(2, this.background.maxZoom - coords.z);
		const [minX, minY] = this.background.imageToWorld(coords.x * size * factor, coords.y * size * factor);
		const [maxX, maxY] = this.background.imageToWorld((coords.x + 1) * size * factor, (coords.y + 1) * size * factor);
		const cmPerPixel = (maxX - minX) / size;

		const tiles = this.photo.tiles(this.photo.levelFor(cmPerPixel), minX, minY, maxX, maxY);
		let pending = tiles.length;
		const finish = (): void => {
			if (--pending === 0) {
				done(undefined, box);
			}
		};
		// Rounded edges, so neighbours share a pixel boundary instead of leaving hairlines between them.
		const edgeX = (x: number): number => Math.round((x - minX) / cmPerPixel);
		const edgeY = (y: number): number => Math.round((y - minY) / cmPerPixel);
		// The edge tiles are black past the world's border; this frame cuts them off there.
		const world = this.photo.world;
		const frameLeft = Math.max(0, edgeX(world.minX));
		const frameTop = Math.max(0, edgeY(world.minY));
		const frame = document.createElement('div');
		frame.className = 'map-photo-frame';
		frame.style.left = `${frameLeft}px`;
		frame.style.top = `${frameTop}px`;
		frame.style.width = `${Math.min(size, edgeX(world.maxX)) - frameLeft}px`;
		frame.style.height = `${Math.min(size, edgeY(world.maxY)) - frameTop}px`;
		box.appendChild(frame);
		for (const tile of tiles) {
			const image = document.createElement('img');
			image.alt = '';
			image.decoding = 'async';
			const left = edgeX(tile.minX);
			const top = edgeY(tile.minY);
			image.style.left = `${left - frameLeft}px`;
			image.style.top = `${top - frameTop}px`;
			image.style.width = `${edgeX(tile.maxX) - left}px`;
			image.style.height = `${edgeY(tile.maxY) - top}px`;
			image.onload = finish;
			image.onerror = finish;
			image.src = tile.url;
			frame.appendChild(image);
		}
		if (tiles.length === 0) {
			// Leaflet files the tile only after createTile returns; an earlier done() is dropped and the tile never shows.
			queueMicrotask(() => done(undefined, box));
		}
		return box;
	}

}
