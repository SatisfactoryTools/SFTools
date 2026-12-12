/** What the export panel asks for; the map adds where and what to draw. */
export interface MapExportRequest
{
	readonly scope: 'view' | 'whole';
	readonly width: number;
	readonly legend: boolean;
	/** Credit the photo background, when there is one. */
	readonly credit: boolean;
}
