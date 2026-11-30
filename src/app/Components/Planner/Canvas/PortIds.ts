import {PortInfo} from '@src/Components/Planner/Canvas/PortInfo';

/** Port ids are `in|<item class>` or `out|<item class>`: one port per distinct item on each side. */
export class PortIds
{

	public static of(side: 'in' | 'out', itemClassName: string): string
	{
		return `${side}|${itemClassName}`;
	}

	public static parse(portId: string | null): PortInfo | null
	{
		if (!portId) {
			return null;
		}
		const separator = portId.indexOf('|');
		const side = portId.slice(0, separator);
		if (separator < 0 || (side !== 'in' && side !== 'out')) {
			return null;
		}
		return {side, itemClassName: portId.slice(separator + 1)};
	}

	public static ofMagnet(magnet: Element | null | undefined): string | null
	{
		if (!magnet) {
			return null;
		}
		const carrier = magnet.hasAttribute('port') ? magnet : magnet.closest('[port]');
		return carrier?.getAttribute('port') ?? null;
	}

}
