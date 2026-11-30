import {Graph as X6Graph} from '@antv/x6';
import {NodeGeometry} from '@src/Components/Planner/Canvas/NodeGeometry';

/**
 * The x6 shapes are registered globally, with every static attr scaled by the node scale: X6 `ref*` attrs ignore
 * ancestor `<g transform>`, so a scale group around the node would not work.
 */
export class PlannerShapeRegistry
{

	public static readonly NODE = 'planner-node';
	public static readonly SUBPLAN_NODE = 'planner-subplan-node';

	private static registeredScale: number | null = null;

	public static ensure(scale: number): void
	{
		if (PlannerShapeRegistry.registeredScale === scale) {
			return;
		}
		PlannerShapeRegistry.registerNode(scale);
		PlannerShapeRegistry.registerSubplanNode(scale);
		PlannerShapeRegistry.registeredScale = scale;
	}

	private static registerNode(scale: number): void
	{
		const px = (value: number): number => value * scale;
		const g = NodeGeometry;

		const statSloopMarkup: {tagName: string; selector: string; className: string}[] = [];
		const statSloopAttrs: Record<string, object> = {};
		for (let i = 0; i < g.STAT_SLOOP_MAX_LINES; i++) {
			statSloopMarkup.push({tagName: 'image', selector: `statSloop${i}`, className: 'pn-detail'});
			statSloopAttrs[`statSloop${i}`] = {refX: 0.5, refY: 0, width: px(g.STAT_SLOOP_SIZE), height: px(g.STAT_SLOOP_SIZE)};
		}

		X6Graph.registerNode(PlannerShapeRegistry.NODE, {
			inherit: 'rect',
			markup: [
				{tagName: 'rect', selector: 'body', className: 'pn-body'},
				{tagName: 'text', selector: 'name', className: 'pn-detail'},
				{tagName: 'text', selector: 'machines', className: 'pn-detail'},
				{tagName: 'text', selector: 'stats', className: 'pn-detail'},
				{tagName: 'text', selector: 'zoomedOutName', className: 'pn-zoomed-out-name'},
				...statSloopMarkup,
				{tagName: 'image', selector: 'machineIcon', className: 'pn-machine'},
				{tagName: 'image', selector: 'sloop', className: 'pn-sloop'},
				{tagName: 'image', selector: 'lock', className: 'pn-lock'},
				{tagName: 'image', selector: 'done', className: 'pn-done'},
				{tagName: 'image', selector: 'inputWarning', className: 'pn-input-warning'},
				{tagName: 'image', selector: 'outputWarning', className: 'pn-output-warning'},
				{tagName: 'image', selector: 'capacityWarning', className: 'pn-capacity-warning'},
			],
			attrs: {
				// Restates x6's inherited rect defaults (white body, black text), which match by element name.
				rect: PlannerShapeRegistry.fallbackBody(),
				text: {fill: g.NODE_FALLBACK_TEXT},
				body: {refWidth: '100%', refHeight: '100%', ...PlannerShapeRegistry.fallbackBody()},
				...statSloopAttrs,
				machineIcon: {
					refX: 0,
					x: px(g.CORNER_INSET),
					refY: 0,
					y: px(g.CORNER_INSET),
					width: px(g.NODE_ICON_SIZE),
					height: px(g.NODE_ICON_SIZE),
				},
				// refDx offsets from the right edge (refX: 1 would be an absolute 1px).
				sloop: {
					refDx: -px(g.SLOOP_ICON_SIZE + g.CORNER_INSET),
					refY: 0,
					y: px(g.CORNER_INSET),
					width: px(g.SLOOP_ICON_SIZE),
					height: px(g.SLOOP_ICON_SIZE),
					cursor: 'help',
				},
				lock: PlannerShapeRegistry.lockAttrs(scale),
				done: PlannerShapeRegistry.doneAttrs(scale),
				inputWarning: {
					refX: 0,
					x: px(g.CORNER_INSET),
					refY: 0.5,
					y: -px(g.WARNING_ICON_SIZE / 2),
					width: px(g.WARNING_ICON_SIZE),
					height: px(g.WARNING_ICON_SIZE),
					cursor: 'help',
				},
				outputWarning: {
					refDx: -px(g.WARNING_ICON_SIZE + g.CORNER_INSET),
					refY: 0.5,
					y: -px(g.WARNING_ICON_SIZE / 2),
					width: px(g.WARNING_ICON_SIZE),
					height: px(g.WARNING_ICON_SIZE),
					cursor: 'help',
				},
				capacityWarning: {
					refDx: -px(g.WARNING_ICON_SIZE + g.CORNER_INSET),
					refDy: -px(g.WARNING_ICON_SIZE + g.CORNER_INSET),
					width: px(g.WARNING_ICON_SIZE),
					height: px(g.WARNING_ICON_SIZE),
					cursor: 'help',
				},
				name: {
					refX: 0.5,
					refY: '38%',
					textAnchor: 'middle',
					textVerticalAnchor: 'middle',
					fontWeight: 'bold',
					fontSize: px(g.NODE_NAME_FONT_SIZE),
					fill: g.NODE_NAME_TEXT,
				},
				machines: {
					refX: 0.5,
					refY: px(g.RECIPE_MACHINES_Y),
					textAnchor: 'middle',
					textVerticalAnchor: 'middle',
					fontWeight: 'bold',
					fontSize: px(g.NODE_FONT_SIZE),
					fill: g.NODE_DETAIL_TEXT,
				},
				stats: {
					refX: 0.5,
					refY: '72%',
					textAnchor: 'middle',
					textVerticalAnchor: 'middle',
					fontSize: px(g.NODE_FONT_SIZE),
					fill: g.NODE_STATS_TEXT,
				},
				zoomedOutName: PlannerShapeRegistry.zoomedOutNameAttrs(),
			},
		}, true);
	}

	private static registerSubplanNode(scale: number): void
	{
		const px = (value: number): number => value * scale;
		const g = NodeGeometry;

		const subplanIoMarkup: {tagName: string; selector: string}[] = [];
		const subplanIoAttrs: Record<string, object> = {};
		for (let i = 0; i < g.SUBPLAN_IO_MAX; i++) {
			subplanIoMarkup.push({tagName: 'image', selector: `in${i}`});
			subplanIoMarkup.push({tagName: 'image', selector: `out${i}`});
			const y = px(g.SUBPLAN_IO_TOP + i * g.SUBPLAN_IO_ROW_H);
			subplanIoAttrs[`in${i}`] = {refX: 0, x: px(10), refY: 0, y, width: px(g.SUBPLAN_IO_ICON), height: px(g.SUBPLAN_IO_ICON)};
			subplanIoAttrs[`out${i}`] = {refDx: -px(g.SUBPLAN_IO_ICON + 10), refY: 0, y, width: px(g.SUBPLAN_IO_ICON), height: px(g.SUBPLAN_IO_ICON)};
		}

		X6Graph.registerNode(PlannerShapeRegistry.SUBPLAN_NODE, {
			inherit: 'rect',
			markup: [
				{tagName: 'rect', selector: 'body', className: 'pn-body'},
				{tagName: 'text', selector: 'name', className: 'pn-detail'},
				{tagName: 'text', selector: 'stats', className: 'pn-detail'},
				{tagName: 'text', selector: 'zoomedOutName', className: 'pn-zoomed-out-name'},
				...subplanIoMarkup,
				{tagName: 'text', selector: 'inMore'},
				{tagName: 'text', selector: 'outMore'},
				{tagName: 'image', selector: 'lock', className: 'pn-lock'},
				{tagName: 'image', selector: 'done', className: 'pn-done'},
			],
			attrs: {
				rect: PlannerShapeRegistry.fallbackBody(),
				text: {fill: g.NODE_FALLBACK_TEXT},
				body: {refWidth: '100%', refHeight: '100%', ...PlannerShapeRegistry.fallbackBody()},
				name: {refX: 0.5, refY: 0.5, y: px(-10), textAnchor: 'middle', textVerticalAnchor: 'middle', fontWeight: 'bold', fontSize: px(g.SUBPLAN_NAME_FONT_SIZE), fill: g.NODE_NAME_TEXT},
				stats: {refX: 0.5, refY: 0.5, y: px(12), textAnchor: 'middle', textVerticalAnchor: 'middle', fontSize: px(13), fill: g.NODE_STATS_TEXT},
				zoomedOutName: PlannerShapeRegistry.zoomedOutNameAttrs(),
				...subplanIoAttrs,
				inMore: {refX: 0, x: px(10), refY: 0, y: px(g.SUBPLAN_MORE_Y), textAnchor: 'start', textVerticalAnchor: 'middle', fontSize: px(11), fill: g.NODE_STATS_TEXT},
				outMore: {refDx: px(-10), refY: 0, y: px(g.SUBPLAN_MORE_Y), textAnchor: 'end', textVerticalAnchor: 'middle', fontSize: px(11), fill: g.NODE_STATS_TEXT},
				lock: PlannerShapeRegistry.lockAttrs(scale),
				done: PlannerShapeRegistry.doneAttrs(scale),
			},
		}, true);
	}

	private static fallbackBody(): Record<string, string | number>
	{
		return {fill: NodeGeometry.NODE_FALLBACK_FILL, stroke: NodeGeometry.NODE_FALLBACK_STROKE, strokeWidth: NodeGeometry.NODE_STROKE_WIDTH, rx: 5, ry: 5};
	}

	private static lockAttrs(scale: number): Record<string, string | number>
	{
		const size = NodeGeometry.LOCK_ICON_SIZE * scale;
		return {refDx: -(NodeGeometry.LOCK_ICON_SIZE + NodeGeometry.CORNER_INSET) * scale, refY: 0, y: NodeGeometry.CORNER_INSET * scale, width: size, height: size, cursor: 'help'};
	}

	private static doneAttrs(scale: number): Record<string, string | number>
	{
		const size = NodeGeometry.DONE_ICON_SIZE * scale;
		const inset = -(NodeGeometry.DONE_ICON_SIZE + NodeGeometry.CORNER_INSET) * scale;
		return {refDx: inset, refDy: inset, width: size, height: size};
	}

	private static zoomedOutNameAttrs(): Record<string, string | number>
	{
		return {refX: 0.5, refY: 0.5, textAnchor: 'middle', textVerticalAnchor: 'middle', fontWeight: 'bold', fill: NodeGeometry.NODE_NAME_TEXT, display: 'none'};
	}

}
