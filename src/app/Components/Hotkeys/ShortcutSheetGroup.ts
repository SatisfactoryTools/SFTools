import {ShortcutSheetRow} from '@src/Components/Hotkeys/ShortcutSheetRow';

export interface ShortcutSheetGroup
{
	readonly label: string;
	readonly description: string;
	readonly rows: readonly ShortcutSheetRow[];
}
