import {HotkeyBinding} from '@src/Model/Hotkeys/HotkeyBinding';
import {HotkeyFormatter} from '@src/Model/Hotkeys/HotkeyFormatter';

/** Keys browsers keep for themselves (new window, new tab, close tab, quit) and never pass to a web page. */
export class BrowserReservedKeys
{

	private static readonly BINDINGS: readonly HotkeyBinding[] = [
		{key: 'n', ctrl: true},
		{key: 'n', ctrl: true, shift: true},
		{key: 't', ctrl: true},
		{key: 't', ctrl: true, shift: true},
		{key: 'w', ctrl: true},
		{key: 'w', ctrl: true, shift: true},
		{key: 'q', ctrl: true, shift: true},
		{key: 'Tab', ctrl: true},
		{key: 'Tab', ctrl: true, shift: true},
		{key: 'PageUp', ctrl: true},
		{key: 'PageDown', ctrl: true},
		{key: 'F4', alt: true},
		{key: 'F4', ctrl: true},
		{key: 'F11'},
		{key: 'n', meta: true},
		{key: 'n', meta: true, shift: true},
		{key: 't', meta: true},
		{key: 'w', meta: true},
		{key: 'q', meta: true},
	];

	private static signatures: Set<string> | null = null;

	public static has(binding: HotkeyBinding | null, formatter: HotkeyFormatter): boolean
	{
		if (binding === null) {
			return false;
		}
		BrowserReservedKeys.signatures ??= new Set(BrowserReservedKeys.BINDINGS.map(reserved => formatter.signature(reserved)));
		return BrowserReservedKeys.signatures.has(formatter.signature(binding));
	}

}
