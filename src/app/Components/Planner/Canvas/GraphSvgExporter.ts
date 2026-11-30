import {Injectable} from '@angular/core';
import {Graph as X6Graph, Node as X6Node} from '@antv/x6';
import {CanvasClasses} from '@src/Components/Planner/Canvas/CanvasClasses';
import {CanvasStyle} from '@src/Components/Planner/Canvas/CanvasStyle';
import {NodeGeometry} from '@src/Components/Planner/Canvas/NodeGeometry';
import {PlannerEdgePresenter} from '@src/Components/Planner/Canvas/PlannerEdgePresenter';
import {ExportBox} from '@src/Model/Export/ExportBox';
import {GraphSvgCleaner} from '@src/Model/Export/GraphSvgCleaner';
import {GraphSvgSnapshot} from '@src/Model/Export/GraphSvgSnapshot';

@Injectable({providedIn: 'root'})
export class GraphSvgExporter
{

	private static readonly MARGIN = 40;
	private static readonly SAMPLE_MARGIN = 12;

	public constructor(
		private readonly svgCleaner: GraphSvgCleaner,
		private readonly edgePresenter: PlannerEdgePresenter,
	)
	{
	}

	/** bodyStroke gives the unselected border colour of a node cell, or null for a cell that is not a plan node. */
	public async snapshot(x6Graph: X6Graph, bodyStroke: (cellId: string) => string | null): Promise<GraphSvgSnapshot | null>
	{
		if (x6Graph.getNodes().length === 0) {
			return null;
		}
		const content = this.boxWithMargin(x6Graph.getContentArea(), GraphSvgExporter.MARGIN);
		const sample = this.boxWithMargin(this.sampleNode(x6Graph, content).getBBox(), GraphSvgExporter.SAMPLE_MARGIN);
		// Styling is in presentation attributes; x6's copyStyles would inline every computed property (the viewport's pan/zoom matrix among them) and bloat the file.
		const fontFamily = getComputedStyle(x6Graph.container).fontFamily;
		const text = await x6Graph.toSVGAsync({
			viewBox: content,
			preserveDimensions: true,
			copyStyles: false,
			beforeSerialize: svg => this.clean(svg, fontFamily, bodyStroke),
		});
		const root = new DOMParser().parseFromString(text, 'image/svg+xml').documentElement;
		if (!(root instanceof SVGSVGElement)) {
			throw new Error('The graph could not be exported.');
		}
		// x6 leaves an icon's original URL in place when fetching it fails, and an SVG drawn into a canvas cannot load external images, so the PNG would silently have no icons.
		if (this.hasExternalImages(root)) {
			throw new Error('Some icons could not be loaded, so the image would be missing them. Check your connection and try again.');
		}
		return new GraphSvgSnapshot(root, content, sample);
	}

	private hasExternalImages(svg: SVGSVGElement): boolean
	{
		return Array.from(svg.querySelectorAll('image')).some(image => {
			const href = image.getAttributeNS('http://www.w3.org/1999/xlink', 'href') ?? image.getAttribute('href') ?? '';
			return href !== '' && !href.startsWith('data:');
		});
	}

	private sampleNode(x6Graph: X6Graph, content: ExportBox): X6Node
	{
		const centerX = content.x + content.width / 2;
		const centerY = content.y + content.height / 2;
		let best: X6Node | null = null;
		let bestDistance = Infinity;
		x6Graph.getNodes().forEach(node => {
			const center = node.getBBox().center;
			const distance = (center.x - centerX) ** 2 + (center.y - centerY) ** 2;
			if (distance < bestDistance) {
				best = node;
				bestDistance = distance;
			}
		});
		return best!;
	}

	private boxWithMargin(box: ExportBox, margin: number): ExportBox
	{
		return {
			x: Math.floor(box.x - margin),
			y: Math.floor(box.y - margin),
			width: Math.ceil(box.width + 2 * margin),
			height: Math.ceil(box.height + 2 * margin),
		};
	}

	/** The selection and its highlighted edges are drawn through cell attrs, so the copy carries them; this puts the plain look back. */
	private clean(svg: SVGSVGElement, fontFamily: string, bodyStroke: (cellId: string) => string | null): void
	{
		svg.setAttribute('font-family', fontFamily);
		svg.querySelectorAll('.x6-node-selected rect.pn-body').forEach(body => {
			const cellId = body.closest('[data-cell-id]')?.getAttribute('data-cell-id') ?? '';
			body.setAttribute('stroke', bodyStroke(cellId) ?? NodeGeometry.NODE_FALLBACK_STROKE);
			body.setAttribute('stroke-width', String(NodeGeometry.NODE_STROKE_WIDTH));
		});
		const edgeColor = this.edgePresenter.color();
		svg.querySelectorAll(`path.${CanvasClasses.EDGE_HIGHLIGHT}`).forEach(line => {
			line.setAttribute('stroke', edgeColor);
			line.setAttribute('stroke-width', String(this.edgePresenter.width()));
			line.setAttribute('class', CanvasClasses.EDGE_LINE);
			// x6 keeps one <marker> per arrowhead colour, so a highlighted edge points at an orange one.
			['marker-start', 'marker-mid', 'marker-end'].forEach(name => {
				const markerId = line.getAttribute(name)?.match(/url\(#(.+)\)/)?.[1];
				if (markerId !== undefined) {
					svg.querySelectorAll(`#${CSS.escape(markerId)} [stroke="${CanvasStyle.SELECTED_STROKE}"]`).forEach(arrow => {
						arrow.setAttribute('stroke', edgeColor);
						arrow.setAttribute('fill', edgeColor);
					});
				}
			});
		});
		svg.querySelectorAll(`rect.${CanvasClasses.LABEL_BOX_HIGHLIGHT}`).forEach(box => {
			box.setAttribute('stroke', this.edgePresenter.labelBoxBorder());
			box.setAttribute('stroke-width', String(CanvasStyle.LABEL_BOX_STROKE_WIDTH));
			box.setAttribute('class', `${CanvasClasses.LABEL_HIT} ${CanvasClasses.LABEL_BOX}`);
		});
		this.svgCleaner.clean(svg);
	}

}
