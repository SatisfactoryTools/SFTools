import type * as Leaflet from 'leaflet';

/** The points of a line being measured or an outline being drawn, with a dashed band from the last point to the mouse while placing them. */
export class MapPointLayer
{

	public readonly layer: Leaflet.LayerGroup;

	private band: Leaflet.Polyline | null = null;

	public constructor(
		private readonly leaflet: typeof Leaflet,
		map: Leaflet.Map,
	)
	{
		this.layer = leaflet.layerGroup().addTo(map);
	}

	public clear(): void
	{
		this.layer.clearLayers();
		this.band = null;
	}

	public drawPath(points: Leaflet.LatLng[], style: Leaflet.PolylineOptions, band: boolean): void
	{
		this.leaflet.polyline(points, style).addTo(this.layer);
		if (band) {
			const last = points[points.length - 1];
			this.band = this.leaflet.polyline([last, last], {...style, dashArray: '4 6'}).addTo(this.layer);
		}
	}

	public follow(position: Leaflet.LatLng): void
	{
		this.band?.setLatLngs([this.band.getLatLngs()[0] as Leaflet.LatLng, position]);
	}

}
