/** One photo tile and the world rectangle it covers. */
export interface MapPhotoTile
{
	url: string;
	minX: number;
	minY: number;
	maxX: number;
	maxY: number;
}
