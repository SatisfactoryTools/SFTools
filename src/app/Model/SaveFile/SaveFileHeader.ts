/** The first numbers of a save file: readable even when the rest is not. */
export interface SaveFileHeader
{
	readonly headerType: number;
	readonly saveVersion: number;
	readonly buildVersion: number;
}
