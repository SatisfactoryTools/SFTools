import {SaveFileHeader} from '@src/Model/SaveFile/SaveFileHeader';

/** Which game update wrote a save, told by its save version (the parser's own thresholds). */
export class SaveGameRelease
{

	private static readonly RELEASES: ReadonlyArray<{readonly from: number; readonly label: string}> = [
		{from: 58, label: '1.2 or newer'},
		{from: 51, label: '1.1'},
		{from: 46, label: '1.0'},
		{from: 37, label: 'Update 8'},
		{from: 29, label: 'Update 6 or 7'},
	];

	/** The first save version of 1.0: older saves have other node and item names. */
	private static readonly ONE_ZERO = 46;

	/** The parser reads nothing older. */
	private static readonly OLDEST_READABLE = 29;

	public static label(header: SaveFileHeader): string
	{
		return SaveGameRelease.RELEASES.find(release => header.saveVersion >= release.from)?.label ?? 'an update before Update 6';
	}

	/** "Update 8 (build 264901)". */
	public static describe(header: SaveFileHeader): string
	{
		return header.buildVersion > 0 ? `${SaveGameRelease.label(header)} (build ${header.buildVersion})` : SaveGameRelease.label(header);
	}

	public static beforeOneZero(header: SaveFileHeader): boolean
	{
		return header.saveVersion < SaveGameRelease.ONE_ZERO;
	}

	public static readable(header: SaveFileHeader): boolean
	{
		return header.saveVersion >= SaveGameRelease.OLDEST_READABLE;
	}

}
