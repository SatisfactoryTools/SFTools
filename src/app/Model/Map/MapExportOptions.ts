export interface MapExportOptions
{
	/** Image pixels of the full-size map: the whole map, or what the view shows. */
	readonly bounds: readonly [number, number, number, number];
	/** Width of the exported picture. */
	readonly width: number;
	/** A key of what the picture shows, bottom left. */
	readonly legend: boolean;
	/** The photo's source, bottom right; null for none. */
	readonly credit: string | null;
}
