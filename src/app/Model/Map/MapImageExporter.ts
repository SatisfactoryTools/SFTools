import {Injectable} from '@angular/core';
import {faIndustry, faUser} from '@fortawesome/free-solid-svg-icons';
import {ColorParser} from '@src/Model/ColorParser';
import {CrossOriginImageLoader} from '@src/Model/Map/CrossOriginImageLoader';
import {MapAreaOutline} from '@src/Model/Map/MapAreaOutline';
import {MapBackground} from '@src/Model/Map/MapBackground';
import {MapCheckBadge} from '@src/Model/Map/MapCheckBadge';
import {MapExportOptions} from '@src/Model/Map/MapExportOptions';
import {MapImageOverlay} from '@src/Model/Map/MapImageOverlay';
import {MapLegendEntry} from '@src/Model/Map/MapLegendEntry';
import {MapMarker} from '@src/Model/Map/MapMarker';
import {MapMarkerShape} from '@src/Model/Map/MapMarkerShape';
import {MapMarkerShapes} from '@src/Model/Map/MapMarkerShapes';
import {MapPhoto} from '@src/Model/Map/MapPhoto';
import {MapPin} from '@src/Model/Map/MapPin';

/** Draws the map on a canvas of its own: Leaflet's tiles, DOM markers and canvas layers cannot be captured as one picture. */
@Injectable({providedIn: 'root'})
export class MapImageExporter
{

	/** Browsers refuse larger canvases, or draw them blank. */
	public static readonly MAX_SIDE = 8192;

	private static readonly BACKGROUND = '#141824';

	/** Tiles loaded at once: the whole map at full size is a thousand of them, too many to hold together. */
	private static readonly TILE_BATCH = 32;

	private readonly shapes = new MapMarkerShapes();

	public constructor(
		private readonly images: CrossOriginImageLoader,
	)
	{
	}

	public async export(
		background: MapBackground,
		photo: MapPhoto | null,
		options: MapExportOptions,
		markers: ReadonlyArray<MapMarker>,
		areas: ReadonlyArray<MapAreaOutline>,
		pins: ReadonlyArray<MapPin>,
		heatmap: MapImageOverlay | null,
	): Promise<Blob>
	{
		const [x0, y0, x1, y1] = options.bounds;
		const width = Math.min(MapImageExporter.MAX_SIDE, Math.round(options.width));
		const scale = width / (x1 - x0);
		const height = Math.min(MapImageExporter.MAX_SIDE, Math.round((y1 - y0) * scale));
		const canvas = document.createElement('canvas');
		canvas.width = width;
		canvas.height = height;
		// willReadFrequently keeps the canvas in main memory: a full-size map as one GPU texture loses the graphics context, which leaves a blank picture.
		const context = canvas.getContext('2d', {willReadFrequently: true});
		if (context === null) {
			throw new Error('The picture could not be drawn.');
		}
		context.fillStyle = MapImageExporter.BACKGROUND;
		context.fillRect(0, 0, width, height);

		const project = (wx: number, wy: number): [number, number] => {
			const [px, py] = background.worldToImage(wx, wy);
			return [(px - x0) * scale, (py - y0) * scale];
		};

		if (photo !== null) {
			await this.drawPhoto(context, background, photo, options.bounds, scale, project);
		} else {
			await this.drawTiles(context, background, options.bounds, scale);
		}
		if (heatmap !== null) {
			const image = await this.images.load(heatmap.url);
			if (image !== null) {
				const [left, top] = project(heatmap.minX, heatmap.minY);
				const [right, bottom] = project(heatmap.maxX, heatmap.maxY);
				context.globalAlpha = 0.55;
				context.drawImage(image, left, top, right - left, bottom - top);
				context.globalAlpha = 1;
			}
		}

		// Markers keep a readable size however large the picture is.
		const unit = Math.max(1, Math.min(4, width / 1600));
		for (const area of areas) {
			this.drawArea(context, area, project, unit);
		}
		for (const marker of markers.filter(marker => marker.kind === 'collectible')) {
			this.drawCollectible(context, marker, project, unit);
		}
		for (const marker of markers.filter(marker => marker.kind === 'node' || marker.kind === 'well' || marker.kind === 'geyser')) {
			this.drawNode(context, marker, project, unit);
		}
		for (const pin of pins) {
			const [x, y] = project(pin.x, pin.y);
			this.drawBadge(context, x, y, 11 * unit, pin.color, faIndustry.icon, pin.label, unit);
		}
		for (const marker of markers.filter(marker => marker.kind === 'player')) {
			const [x, y] = project(marker.x, marker.y);
			this.drawBadge(context, x, y, 10 * unit, marker.color, faUser.icon, marker.title, unit);
		}

		if (options.legend) {
			const inside = (wx: number, wy: number): boolean => {
				const [x, y] = project(wx, wy);
				return x >= 0 && y >= 0 && x <= width && y <= height;
			};
			const entries = this.legend(
				markers.filter(marker => inside(marker.x, marker.y)),
				areas.filter(area => area.points.some(([x, y]) => inside(x, y))),
				pins.filter(pin => inside(pin.x, pin.y)),
			);
			this.drawLegend(context, entries, height, unit);
		}
		if (options.credit !== null) {
			this.drawCredit(context, options.credit, width, height, unit);
		}

		return new Promise((resolve, reject) => canvas.toBlob(
			blob => blob === null ? reject(new Error('The picture is too large for this browser.')) : resolve(blob),
			'image/png',
		));
	}

	/** The shallowest tiles that still have a pixel for each pixel of the picture. */
	private async drawTiles(context: CanvasRenderingContext2D, background: MapBackground, bounds: readonly [number, number, number, number], scale: number): Promise<void>
	{
		const [x0, y0, x1, y1] = bounds;
		const zoom = Math.max(background.minZoom, Math.min(background.maxZoom, background.maxZoom + Math.ceil(Math.log2(scale))));
		const factor = Math.pow(2, zoom - background.maxZoom);
		const tiles = Math.ceil(background.size * factor / background.tileSize);
		const tileWorld = background.tileSize / factor;
		const first = (value: number): number => Math.max(0, Math.floor(value / tileWorld));
		const last = (value: number): number => Math.min(tiles - 1, Math.floor(value / tileWorld));
		const tilesToDraw: [number, number][] = [];
		for (let tx = first(x0); tx <= last(x1 - 1); tx++) {
			for (let ty = first(y0); ty <= last(y1 - 1); ty++) {
				tilesToDraw.push([tx, ty]);
			}
		}
		const size = tileWorld * scale;
		await this.drawBatched(
			tilesToDraw,
			([tx, ty]) => background.tileUrlTemplate.replace('{z}', `${zoom}`).replace('{x}', `${tx}`).replace('{y}', `${ty}`),
			// Half a pixel of overlap hides the seams that rounding leaves between tiles.
			([tx, ty], image) => context.drawImage(image, (tx * tileWorld - x0) * scale, (ty * tileWorld - y0) * scale, size + 0.5, size + 0.5),
		);
	}

	private async drawPhoto(
		context: CanvasRenderingContext2D,
		background: MapBackground,
		photo: MapPhoto,
		bounds: readonly [number, number, number, number],
		scale: number,
		project: (x: number, y: number) => [number, number],
	): Promise<void>
	{
		const [x0, y0, x1, y1] = bounds;
		const [minX, minY] = background.imageToWorld(x0, y0);
		const [maxX, maxY] = background.imageToWorld(x1, y1);
		const cmPerPixel = background.cmPerImagePixel() / scale;
		const tiles = photo.tiles(photo.levelFor(cmPerPixel), minX, minY, maxX, maxY);
		// The edge tiles are black past the world's border.
		const [borderLeft, borderTop] = project(photo.world.minX, photo.world.minY);
		const [borderRight, borderBottom] = project(photo.world.maxX, photo.world.maxY);
		context.save();
		context.beginPath();
		context.rect(borderLeft, borderTop, borderRight - borderLeft, borderBottom - borderTop);
		context.clip();
		await this.drawBatched(tiles, tile => tile.url, (tile, image) => {
			const [left, top] = project(tile.minX, tile.minY);
			const [right, bottom] = project(tile.maxX, tile.maxY);
			context.drawImage(image, left, top, right - left + 0.5, bottom - top + 0.5);
		});
		context.restore();
	}

	private drawArea(context: CanvasRenderingContext2D, area: MapAreaOutline, project: (x: number, y: number) => [number, number], unit: number): void
	{
		if (area.points.length < 3) {
			return;
		}
		context.beginPath();
		area.points.forEach(([wx, wy], index) => {
			const [x, y] = project(wx, wy);
			if (index === 0) {
				context.moveTo(x, y);
			} else {
				context.lineTo(x, y);
			}
		});
		context.closePath();
		context.fillStyle = ColorParser.rgba(area.color, area.primary ? 0.12 : 0.08);
		context.fill();
		context.setLineDash(area.primary ? [] : [6 * unit, 5 * unit]);
		context.lineWidth = 2 * unit;
		context.strokeStyle = area.color;
		context.stroke();
		context.setLineDash([]);
	}

	private drawNode(context: CanvasRenderingContext2D, marker: MapMarker, project: (x: number, y: number) => [number, number], unit: number): void
	{
		const [x, y] = project(marker.x, marker.y);
		const size = (marker.kind === 'well' ? 14 : 18) * unit;
		const path = new Path2D(this.shapes.path(marker.purity ?? 'circle'));
		context.save();
		context.translate(x - size / 2, y - size / 2);
		context.scale(size / 20, size / 20);
		context.lineJoin = 'round';
		context.lineWidth = 3.2;
		context.strokeStyle = '#111';
		context.stroke(path);
		context.fillStyle = marker.color;
		context.fill(path);
		context.lineWidth = 1.1;
		context.strokeStyle = 'rgba(255, 255, 255, 0.9)';
		context.stroke(path);
		context.restore();
		if (marker.taken) {
			MapCheckBadge.draw(context, x + size * 0.4, y - size * 0.4, size * 0.26);
		}
	}

	private drawCollectible(context: CanvasRenderingContext2D, marker: MapMarker, project: (x: number, y: number) => [number, number], unit: number): void
	{
		const [x, y] = project(marker.x, marker.y);
		context.beginPath();
		context.arc(x, y, 4.5 * unit, 0, Math.PI * 2);
		context.fillStyle = marker.color;
		context.fill();
		context.lineWidth = 1.5 * unit;
		context.strokeStyle = '#111';
		context.stroke();
		if (marker.collected) {
			MapCheckBadge.draw(context, x + 3.5 * unit, y - 3.5 * unit, 3.5 * unit);
		}
	}

	private drawBadge(
		context: CanvasRenderingContext2D,
		x: number,
		y: number,
		radius: number,
		color: string,
		icon: [number, number, string[], string, string | string[]],
		label: string,
		unit: number,
	): void
	{
		context.beginPath();
		context.arc(x, y, radius, 0, Math.PI * 2);
		context.fillStyle = color;
		context.fill();
		context.lineWidth = 2 * unit;
		context.strokeStyle = '#111';
		context.stroke();

		const [iconWidth, iconHeight, , , path] = icon;
		const size = radius * 1.1;
		const ratio = size / Math.max(iconWidth, iconHeight);
		context.save();
		context.translate(x - iconWidth * ratio / 2, y - iconHeight * ratio / 2);
		context.scale(ratio, ratio);
		context.fillStyle = '#111';
		context.fill(new Path2D(Array.isArray(path) ? path.join(' ') : path));
		context.restore();

		context.font = `700 ${Math.round(12 * unit)}px Lato, sans-serif`;
		context.textAlign = 'left';
		context.textBaseline = 'middle';
		context.lineWidth = 3 * unit;
		context.strokeStyle = 'rgba(17, 17, 17, 0.9)';
		context.strokeText(label, x + radius + 4 * unit, y);
		context.fillStyle = '#fff';
		context.fillText(label, x + radius + 4 * unit, y);
	}

	/** One row per resource and kind of collectible in the picture, then the shapes and marks they use. */
	private legend(markers: ReadonlyArray<MapMarker>, areas: ReadonlyArray<MapAreaOutline>, pins: ReadonlyArray<MapPin>): MapLegendEntry[]
	{
		const entries: MapLegendEntry[] = [];
		const seen = new Set<string>();
		const nodes = markers.filter(marker => marker.kind === 'node' || marker.kind === 'well' || marker.kind === 'geyser');
		for (const marker of [...nodes].sort((a, b) => a.groupLabel.localeCompare(b.groupLabel))) {
			const key = `node:${marker.groupKey}`;
			if (!seen.has(key)) {
				seen.add(key);
				entries.push({label: marker.groupLabel, color: marker.color, mark: 'circle'});
			}
		}
		for (const marker of markers.filter(marker => marker.kind === 'collectible')) {
			const key = `collectible:${marker.groupKey ?? 'items'}`;
			if (!seen.has(key)) {
				seen.add(key);
				entries.push({label: marker.groupKey === null ? 'Items on the ground' : marker.groupLabel, color: marker.color, mark: 'circle'});
			}
		}
		const purities: [MapMarkerShape, string][] = [['impure', 'Impure'], ['normal', 'Normal'], ['pure', 'Pure']];
		for (const [purity, label] of purities) {
			if (nodes.some(marker => marker.purity === purity)) {
				entries.push({label: `${label} node`, color: '#cfd6de', mark: purity});
			}
		}
		if (markers.some(marker => marker.taken)) {
			entries.push({label: 'Taken: an extractor is on it', color: '', mark: 'badge'});
		}
		if (markers.some(marker => marker.collected)) {
			entries.push({label: 'Collected', color: '', mark: 'badge'});
		}
		if (areas.length > 0) {
			entries.push({label: 'Resource area', color: areas[0].color, mark: 'area'});
		}
		if (pins.length > 0) {
			entries.push({label: 'Factory location', color: pins[0].color, mark: 'pin'});
		}
		if (markers.some(marker => marker.kind === 'player')) {
			entries.push({label: 'Player', color: markers.find(marker => marker.kind === 'player')!.color, mark: 'player'});
		}
		return entries;
	}

	/** Bottom left, in as many columns as the picture's height needs. */
	private drawLegend(context: CanvasRenderingContext2D, entries: ReadonlyArray<MapLegendEntry>, height: number, unit: number): void
	{
		if (entries.length === 0) {
			return;
		}
		const font = `${Math.round(12 * unit)}px Lato, sans-serif`;
		context.font = font;
		const row = 18 * unit;
		const padding = 8 * unit;
		const mark = 14 * unit;
		const margin = 10 * unit;
		const perColumn = Math.max(1, Math.floor((height * 0.6 - 2 * padding) / row));
		const columns: MapLegendEntry[][] = [];
		for (let i = 0; i < entries.length; i += perColumn) {
			columns.push(entries.slice(i, i + perColumn));
		}
		const widths = columns.map(column => Math.max(...column.map(entry => context.measureText(entry.label).width)) + mark + 6 * unit);
		const boxWidth = widths.reduce((sum, width) => sum + width, 0) + padding * 2 + (columns.length - 1) * 12 * unit;
		const boxHeight = Math.min(entries.length, perColumn) * row + padding * 2;
		const left = margin;
		const top = height - margin - boxHeight;

		context.fillStyle = 'rgba(20, 24, 36, 0.88)';
		context.fillRect(left, top, boxWidth, boxHeight);
		context.lineWidth = unit;
		context.strokeStyle = '#34475a';
		context.strokeRect(left, top, boxWidth, boxHeight);

		let x = left + padding;
		columns.forEach((column, index) => {
			column.forEach((entry, rowIndex) => {
				const cy = top + padding + rowIndex * row + row / 2;
				this.drawLegendMark(context, entry, x + mark / 2, cy, mark, unit);
				context.font = font;
				context.textAlign = 'left';
				context.textBaseline = 'middle';
				context.fillStyle = '#ebebeb';
				context.fillText(entry.label, x + mark + 6 * unit, cy);
			});
			x += widths[index] + 12 * unit;
		});
	}

	private drawLegendMark(context: CanvasRenderingContext2D, entry: MapLegendEntry, cx: number, cy: number, size: number, unit: number): void
	{
		context.save();
		if (entry.mark === 'badge') {
			MapCheckBadge.draw(context, cx, cy, size * 0.42);
		} else if (entry.mark === 'area') {
			context.fillStyle = ColorParser.rgba(entry.color, 0.15);
			context.fillRect(cx - size / 2, cy - size / 2.6, size, size / 1.3);
			context.lineWidth = 2 * unit;
			context.strokeStyle = entry.color;
			context.strokeRect(cx - size / 2, cy - size / 2.6, size, size / 1.3);
		} else if (entry.mark === 'pin' || entry.mark === 'player') {
			context.beginPath();
			context.arc(cx, cy, size * 0.42, 0, Math.PI * 2);
			context.fillStyle = entry.color;
			context.fill();
			context.lineWidth = 1.5 * unit;
			context.strokeStyle = '#111';
			context.stroke();
		} else {
			const path = new Path2D(this.shapes.path(entry.mark));
			context.translate(cx - size / 2, cy - size / 2);
			context.scale(size / 20, size / 20);
			context.lineJoin = 'round';
			context.lineWidth = 3;
			context.strokeStyle = '#111';
			context.stroke(path);
			context.fillStyle = entry.color;
			context.fill(path);
		}
		context.restore();
	}

	private drawCredit(context: CanvasRenderingContext2D, credit: string, width: number, height: number, unit: number): void
	{
		context.font = `${Math.round(11 * unit)}px Lato, sans-serif`;
		const text = `Photo: ${credit}`;
		const padding = 5 * unit;
		const textWidth = context.measureText(text).width;
		const boxHeight = 16 * unit;
		context.fillStyle = 'rgba(20, 24, 36, 0.8)';
		context.fillRect(width - textWidth - padding * 2, height - boxHeight, textWidth + padding * 2, boxHeight);
		context.fillStyle = '#ebebeb';
		context.textAlign = 'right';
		context.textBaseline = 'middle';
		context.fillText(text, width - padding, height - boxHeight / 2);
	}

	private async drawBatched<T>(tiles: ReadonlyArray<T>, url: (tile: T) => string, draw: (tile: T, image: HTMLImageElement) => void): Promise<void>
	{
		for (let start = 0; start < tiles.length; start += MapImageExporter.TILE_BATCH) {
			await Promise.all(tiles.slice(start, start + MapImageExporter.TILE_BATCH).map(async tile => {
				const image = await this.images.load(url(tile));
				if (image !== null) {
					draw(tile, image);
				}
			}));
		}
	}

}
