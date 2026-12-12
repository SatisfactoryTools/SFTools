import {Graph as X6Graph} from '@antv/x6';
import {InsetSidePortLayout} from '@src/Components/Planner/Canvas/InsetSidePortLayout';
import {CanvasIcons} from '@src/Components/Planner/Canvas/CanvasIcons';
import {NodeGeometry} from '@src/Components/Planner/Canvas/NodeGeometry';

/**
 * The x6 shapes are registered globally, with every static attr scaled by the node scale: X6 `ref*` attrs ignore
 * ancestor `<g transform>`, so a scale group around the node would not work.
 */
export class PlannerShapeRegistry
{

	public static readonly NODE = 'planner-node';
	public static readonly SUBPLAN_NODE = 'planner-subplan-node';
	public static readonly BADGE_LOCK = 'badgeLock';
	public static readonly BADGE_WARNING = 'badgeWarning';
	public static readonly BADGE_DONE = 'badgeDone';
	public static readonly BADGE_SLOOP = 'badgeSloop';
	public static readonly BADGE_SLOOP_ICON = 'badgeSloopIcon';

	private static registeredScale: number | null = null;

	public static ensure(scale: number): void
	{
		InsetSidePortLayout.ensure();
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
				PlannerShapeRegistry.zoomedOutMarkup(),
				...statSloopMarkup,
				{tagName: 'image', selector: 'machineIcon', className: 'pn-machine'},
				...PlannerShapeRegistry.badgesMarkup(),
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
				...PlannerShapeRegistry.badgesAttrs(scale),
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
				...PlannerShapeRegistry.zoomedOutAttrs(),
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
				PlannerShapeRegistry.zoomedOutMarkup(),
				...subplanIoMarkup,
				{tagName: 'text', selector: 'inMore'},
				{tagName: 'text', selector: 'outMore'},
				...PlannerShapeRegistry.badgesMarkup(),
			],
			attrs: {
				rect: PlannerShapeRegistry.fallbackBody(),
				text: {fill: g.NODE_FALLBACK_TEXT},
				body: {refWidth: '100%', refHeight: '100%', ...PlannerShapeRegistry.fallbackBody()},
				name: {refX: 0.5, refY: 0.5, y: px(-10), textAnchor: 'middle', textVerticalAnchor: 'middle', fontWeight: 'bold', fontSize: px(g.SUBPLAN_NAME_FONT_SIZE), fill: g.NODE_NAME_TEXT},
				stats: {refX: 0.5, refY: 0.5, y: px(12), textAnchor: 'middle', textVerticalAnchor: 'middle', fontSize: px(13), fill: g.NODE_STATS_TEXT},
				...PlannerShapeRegistry.zoomedOutAttrs(),
				...subplanIoAttrs,
				inMore: {refX: 0, x: px(10), refY: 0, y: px(g.SUBPLAN_MORE_Y), textAnchor: 'start', textVerticalAnchor: 'middle', fontSize: px(11), fill: g.NODE_STATS_TEXT},
				outMore: {refDx: px(-10), refY: 0, y: px(g.SUBPLAN_MORE_Y), textAnchor: 'end', textVerticalAnchor: 'middle', fontSize: px(11), fill: g.NODE_STATS_TEXT},
				...PlannerShapeRegistry.badgesAttrs(scale),
			},
		}, true);
	}

	private static fallbackBody(): Record<string, string | number>
	{
		return {fill: NodeGeometry.NODE_FALLBACK_FILL, stroke: NodeGeometry.NODE_FALLBACK_STROKE, strokeWidth: NodeGeometry.NODE_STROKE_WIDTH, rx: 5, ry: 5};
	}

	/**
	 * Round status badges centred on the node's corners, so they reach outside it. They scale with the node, not with
	 * the zoom, so neighbouring nodes' badges keep the same gap at every zoom level.
	 */
	private static badgesMarkup(): {tagName: string; selector: string; className: string; children: object[]}[]
	{
		const r = PlannerShapeRegistry;
		return [
			r.badgeMarkup(r.BADGE_SLOOP, 'pn-badge-sloop'),
			r.badgeMarkup(r.BADGE_LOCK, 'pn-badge-lock'),
			r.badgeMarkup(r.BADGE_DONE, 'pn-badge-done'),
			r.badgeMarkup(r.BADGE_WARNING, 'pn-badge-warning'),
		];
	}

	private static badgeMarkup(selector: string, className: string): {tagName: string; selector: string; className: string; children: object[]}
	{
		return {
			tagName: 'g',
			selector,
			className: `pn-badge ${className}`,
			children: [{
				tagName: 'g',
				selector: `${selector}Inner`,
				className: 'pn-badge-inner',
				children: [
					{tagName: 'circle', selector: `${selector}Ring`},
					{tagName: 'image', selector: `${selector}Icon`},
				],
			}],
		};
	}

	private static badgesAttrs(scale: number): Record<string, Record<string, string | number | Record<string, string>>>
	{
		const r = PlannerShapeRegistry;
		const g = NodeGeometry;
		// refDx/refDy: offsets from the right/bottom edge (refX: 1 would be an absolute 1px).
		return {
			...r.badgeAttrs(r.BADGE_LOCK, {refX: 0, refY: 0}, g.BADGE_LOCK_STROKE, CanvasIcons.BADGE_LOCK, g.BADGE_ICON_SIZE, scale),
			...r.badgeAttrs(r.BADGE_WARNING, {refDx: 0, refY: 0}, g.BADGE_WARNING_STROKE, CanvasIcons.BADGE_WARNING, g.BADGE_ICON_SIZE, scale),
			...r.badgeAttrs(r.BADGE_DONE, {refDx: 0, refDy: 0}, g.BADGE_DONE_STROKE, CanvasIcons.BADGE_DONE, g.BADGE_ICON_SIZE, scale),
			...r.badgeAttrs(r.BADGE_SLOOP, {refX: 0, refDy: 0}, g.BADGE_SLOOP_STROKE, '', g.BADGE_SLOOP_ICON_SIZE, scale),
		};
	}

	private static badgeAttrs(
		selector: string,
		position: Record<string, number>,
		stroke: string,
		icon: string,
		iconSize: number,
		scale: number,
	): Record<string, Record<string, string | number | Record<string, string>>>
	{
		const g = NodeGeometry;
		const radius = g.BADGE_RADIUS * scale;
		const size = iconSize * scale;
		return {
			[selector]: {...position, display: 'none', cursor: 'help'},
			[`${selector}Ring`]: {r: radius, cx: 0, cy: 0, fill: g.BADGE_FILL, stroke, strokeWidth: g.BADGE_STROKE_WIDTH * scale},
			[`${selector}Icon`]: {x: -size / 2, y: -size / 2, width: size, height: size, ...(icon ? {'xlink:href': icon} : {})},
		};
	}

	/** The texts are centred by the refX/refY 0.5 every <text> inherits from x6's rect shape, plus an x/y offset. */
	private static zoomedOutMarkup(): {tagName: string; selector: string; className: string; children: {tagName: string; selector: string; className: string}[]}
	{
		return {
			tagName: 'g',
			selector: 'zoomedOut',
			className: 'pn-zoomed-out',
			children: [
				{tagName: 'text', selector: 'zoomedOutName', className: 'pn-zoomed-out-name'},
				{tagName: 'text', selector: 'zoomedOutCount', className: 'pn-zoomed-out-count'},
			],
		};
	}

	private static zoomedOutAttrs(): Record<string, Record<string, string | number>>
	{
		return {
			zoomedOut: {display: 'none'},
			zoomedOutName: {textAnchor: 'middle', textVerticalAnchor: 'middle', fontWeight: 'bold', fill: NodeGeometry.NODE_NAME_TEXT},
			zoomedOutCount: {textAnchor: 'middle', textVerticalAnchor: 'middle', fontWeight: 'bold', fill: NodeGeometry.NODE_DETAIL_TEXT},
		};
	}

}
