import {SaveFolderHint} from '@src/Model/SaveFile/SaveFolderHint';

/** Where the game keeps its saves: a file picker cannot be pointed at a folder, but its address bar takes these paths. */
export class SaveFolderHints
{

	public static readonly ALL: ReadonlyArray<SaveFolderHint> = [
		{
			system: 'windows',
			label: 'Windows',
			path: '%LOCALAPPDATA%\\FactoryGame\\Saved\\SaveGames',
			howTo: 'Paste it into the address bar of the window that opens.',
		},
		{
			system: 'linux',
			label: 'Linux and Steam Deck (Proton)',
			path: '~/.steam/steam/steamapps/compatdata/526870/pfx/drive_c/users/steamuser/AppData/Local/FactoryGame/Saved/SaveGames',
			howTo: 'In the window that opens, press Ctrl+L and paste it.',
		},
		{
			system: 'mac',
			label: 'Mac (CrossOver)',
			path: '~/Library/Application Support/CrossOver/Bottles/Steam/drive_c/users/crossover/AppData/Local/FactoryGame/Saved/SaveGames',
			howTo: 'In the window that opens, press Cmd+Shift+G and paste it. Use your bottle\'s name if it is not "Steam".',
		},
	];

	/** The hint for this computer first. */
	public static ordered(userAgent: string): SaveFolderHint[]
	{
		const system = SaveFolderHints.detect(userAgent);
		return [...SaveFolderHints.ALL].sort((a, b) => Number(b.system === system) - Number(a.system === system));
	}

	private static detect(userAgent: string): SaveFolderHint['system']
	{
		if (/Macintosh|Mac OS X/.test(userAgent)) {
			return 'mac';
		}
		return /Linux|X11|CrOS/.test(userAgent) && !/Android/.test(userAgent) ? 'linux' : 'windows';
	}

}
