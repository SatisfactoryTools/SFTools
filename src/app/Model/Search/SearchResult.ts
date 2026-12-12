import {IconDefinition} from '@fortawesome/free-solid-svg-icons';
import {HotkeyAction} from '@src/Model/Hotkeys/HotkeyAction';
import {SearchFragment} from '@src/Model/Search/SearchFragment';
import {SearchResultType} from '@src/Model/Search/SearchResultType';

export interface SearchResult
{
	type: SearchResultType;
	/** className for codex entities, version/plan/folder id, or a help path ('slug' / 'slug#section'). */
	id: string;
	name: string;
	icons: (string | null)[];
	score: number;
	nameFragments: SearchFragment[];
	snippet: SearchFragment[] | null;
	/** Replaces the kind's own label, e.g. a subplan among plans. */
	kindLabel?: string;
	/** The mod a codex entity comes from; absent for everything else. */
	mod?: string | null;
	/** Shop purchases and building parts: listed after everything else of the same kind of match. */
	demoted?: boolean;
	/** Pages, settings and actions run this instead of navigating by type. */
	run?: () => void;
	hotkey?: HotkeyAction;
	faIcon?: IconDefinition;
}
