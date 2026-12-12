import {Graph as X6Graph, type Rectangle} from '@antv/x6';
import type {PortLayoutResult} from '@antv/x6/lib/registry/port-layout';

/**
 * Like x6's left/right/top/bottom port layouts, but keeps the ends of the side free for the corner badges. The inset
 * shrinks when the side is too short to fit every port at its minimum spacing.
 */
export class InsetSidePortLayout
{

	public static readonly NAME = 'pg-inset-side';

	private static registered = false;

	public static ensure(): void
	{
		if (InsetSidePortLayout.registered) {
			return;
		}
		X6Graph.registerPortLayout(InsetSidePortLayout.NAME, InsetSidePortLayout.layout, true);
		InsetSidePortLayout.registered = true;
	}

	private static layout(ports: Record<string, unknown>[], bbox: Rectangle, args: Record<string, unknown>): PortLayoutResult[]
	{
		const side = args['side'] as 'left' | 'right' | 'top' | 'bottom';
		const wantedInset = Number(args['inset'] ?? 0);
		const minSpacing = Number(args['minSpacing'] ?? 0);
		const vertical = side === 'left' || side === 'right';
		const length = vertical ? bbox.height : bbox.width;
		const inset = Math.max(0, Math.min(wantedInset, (length - ports.length * minSpacing) / 2));
		const usable = length - 2 * inset;
		return ports.map((port, index) => {
			const along = inset + usable * (index + 0.5) / ports.length;
			const x = vertical ? (side === 'left' ? 0 : bbox.width) : along;
			const y = vertical ? along : (side === 'top' ? 0 : bbox.height);
			return {
				position: {x: Math.round(x + Number(port['dx'] ?? 0)), y: Math.round(y + Number(port['dy'] ?? 0))},
				angle: 0,
			};
		});
	}

}
