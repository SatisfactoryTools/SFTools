import {ExportBox} from '@src/Model/Export/ExportBox';
import {GraphSvgSnapshot} from '@src/Model/Export/GraphSvgSnapshot';

/** A picture the rasterizer can ask for piece by piece: any part of the box can be rendered as its own SVG. */
export class SnapshotRasterSource
{

	public constructor(
		private readonly snapshot: GraphSvgSnapshot,
		public readonly box: ExportBox,
		private readonly background: string | null,
	)
	{
	}

	public render(box: ExportBox): string
	{
		return this.snapshot.render(box, this.background);
	}

}
