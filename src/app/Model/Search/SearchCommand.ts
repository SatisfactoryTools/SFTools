import {IconDefinition} from '@fortawesome/free-solid-svg-icons';
import {HotkeyAction} from '@src/Model/Hotkeys/HotkeyAction';

/** A page, a setting or an action the search can open or run. */
export interface SearchCommand
{
	readonly id: string;
	readonly type: 'page' | 'setting' | 'action';
	readonly label: string;
	/** Second line, e.g. "Settings › Graph". */
	readonly detail?: string | null;
	/** Extra words it is found by; they match weaker than the label. */
	readonly keywords?: string;
	readonly kindLabel?: string;
	readonly hotkey?: HotkeyAction;
	readonly icon?: IconDefinition;
	run(): void;
}
