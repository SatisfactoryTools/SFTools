import {Injectable} from '@angular/core';
import type {Metadata as PortsMetadata, PortMetadata} from '@antv/x6/lib/model/port';
import type {NodeMetadata} from '@antv/x6/lib/model/node';
import {BoxSize} from '@src/Components/Planner/Canvas/BoxSize';
import {CanvasStyle} from '@src/Components/Planner/Canvas/CanvasStyle';
import {CanvasZ} from '@src/Components/Planner/Canvas/CanvasZ';
import {NodeGeometry} from '@src/Components/Planner/Canvas/NodeGeometry';
import {NodeStyle} from '@src/Components/Planner/Canvas/NodeStyle';
import {PlannerShapeRegistry} from '@src/Components/Planner/Canvas/PlannerShapeRegistry';
import {PortIds} from '@src/Components/Planner/Canvas/PortIds';
import {ZoomedOutNameLayout} from '@src/Components/Planner/ZoomedOutNameLayout';
import {Item} from '@src/Model/Data/Entities/Item';
import {IconUrlService} from '@src/Model/Data/IconUrlService';
import {VersionManager} from '@src/Model/Data/VersionManager';
import {RateFormatter} from '@src/Model/RateFormatter';
import {PlanBreakdownService} from '@src/Model/Planner/Breakdown/PlanBreakdownService';
import {ClockSpeedResolver} from '@src/Model/Planner/ClockSpeedResolver';
import {GraphMetrics} from '@src/Model/Planner/Graph/GraphMetrics';
import {GraphNodeWarnings} from '@src/Model/Planner/Graph/GraphNodeWarnings';
import {GraphLayoutResolver} from '@src/Model/Planner/GraphLayoutResolver';
import {PlanManager} from '@src/Model/Planner/PlanManager';
import {PlanNameResolver} from '@src/Model/Planner/PlanNameResolver';
import {SpecialClasses} from '@src/Model/Planner/SpecialClasses';
import {AugmenterNode} from '@src/Model/Planner/Solver/Response/AugmenterNode';
import {ByproductNode} from '@src/Model/Planner/Solver/Response/ByproductNode';
import {GeneratorNode} from '@src/Model/Planner/Solver/Response/GeneratorNode';
import {InputNode} from '@src/Model/Planner/Solver/Response/InputNode';
import {ItemAmountNode} from '@src/Model/Planner/Solver/Response/ItemAmountNode';
import {MachineGroup} from '@src/Model/Planner/Solver/Response/MachineGroup';
import {InsetSidePortLayout} from '@src/Components/Planner/Canvas/InsetSidePortLayout';
import {MineNode} from '@src/Model/Planner/Solver/Response/MineNode';
import {Node} from '@src/Model/Planner/Solver/Response/Node';
import {NodeIO} from '@src/Model/Planner/Solver/Response/NodeIO';
import {ProductNode} from '@src/Model/Planner/Solver/Response/ProductNode';
import {RecipeNode} from '@src/Model/Planner/Solver/Response/RecipeNode';
import {SinkNode} from '@src/Model/Planner/Solver/Response/SinkNode';
import {SubplanNode} from '@src/Model/Planner/Solver/Response/SubplanNode';
import {NodeFillResolver} from '@src/Model/Settings/NodeFillResolver';
import {SettingsManager} from '@src/Model/Settings/SettingsManager';

@Injectable({providedIn: 'root'})
export class PlannerNodePresenter
{

	private static readonly PORT_RADIUS = 8;
	private static readonly PORT_ICON_SIZE = 12;
	private static readonly PORT_FILL = '#1e2d3b';
	private static readonly PORT_STROKE = '#8ea9c9';

	private readonly zoomedOutNames = new ZoomedOutNameLayout();

	public constructor(
		private readonly versionManager: VersionManager,
		private readonly iconUrls: IconUrlService,
		private readonly rateFormatter: RateFormatter,
		private readonly planManager: PlanManager,
		private readonly planNames: PlanNameResolver,
		private readonly settings: SettingsManager,
		private readonly graphLayout: GraphLayoutResolver,
		private readonly breakdown: PlanBreakdownService,
		private readonly clockSpeeds: ClockSpeedResolver,
	)
	{
	}

	public metadata(node: Node, warnings: GraphNodeWarnings | undefined, readOnly: boolean): NodeMetadata
	{
		return node instanceof SubplanNode
			? this.subplanMetadata(node, readOnly)
			: this.nodeMetadata(node, warnings, readOnly);
	}

	public styleFor(node: Node, warnings: GraphNodeWarnings | undefined): NodeStyle
	{
		const style = {...this.baseStyleFor(node), locked: node.locked};
		return warnings ? {...style, bodyStroke: NodeGeometry.WARNING_STROKE, warning: true} : style;
	}

	public sizeFor(node: Node): BoxSize
	{
		const base = this.baseSizeFor(node);
		const scale = this.nodeScale();
		return {width: base.width * scale, height: base.height * scale};
	}

	public displayName(node: Node): string
	{
		return node instanceof SubplanNode ? this.subplanDisplayName(node) : node.getDisplayName();
	}

	public nodeScale(): number
	{
		return this.settings.graph().nodeScale;
	}

	private nodeMetadata(node: Node, warnings: GraphNodeWarnings | undefined, readOnly: boolean): NodeMetadata
	{
		const g = NodeGeometry;
		const style = this.styleFor(node, warnings);
		const size = this.sizeFor(node);
		const sloopIcon = this.sloopIconFor(node);
		const sloopGlow = sloopIcon !== '' && this.settings.graph().sloopGlow;
		const cornerSloop = sloopIcon !== '' && this.settings.graph().showSloopCornerIcon ? sloopIcon : '';
		const scale = this.nodeScale();
		const textShift = this.hasLeftIcon(node) ? g.TEXT_SHIFT * scale : 0;
		const labelOffset = node instanceof RecipeNode || node instanceof SinkNode
			? this.labelBlockOffset(style.stats, size.height)
			: 0;
		const recipeLabelAttrs = node instanceof RecipeNode || node instanceof SinkNode
			? {
				name: {refY: g.RECIPE_NAME_Y * scale + labelOffset, fontSize: g.RECIPE_NAME_FONT_SIZE * scale},
				machines: {refY: g.RECIPE_MACHINES_Y * scale + labelOffset},
				stats: {
					refY: g.RECIPE_STATS_Y * scale + labelOffset,
					textVerticalAnchor: 'top',
					lineHeight: g.RECIPE_STATS_LINE_HEIGHT * scale,
				},
			}
			: {name: {}, machines: {}, stats: {}};
		// Faded per element so the `done` check stays opaque.
		const fade = node.done ? {opacity: CanvasStyle.DONE_OPACITY} : {};
		return {
			id: node.id,
			shape: PlannerShapeRegistry.NODE,
			zIndex: CanvasZ.NODE_BASE,
			x: node.x,
			y: node.y,
			width: size.width,
			height: size.height,
			ports: this.portsFor(node, readOnly),
			attrs: {
				body: {
					fill: style.bodyFill,
					stroke: style.bodyStroke,
					strokeWidth: g.NODE_STROKE_WIDTH,
					rx: 5,
					ry: 5,
					...(sloopGlow
						? {filter: {name: 'dropShadow', args: {dx: 0, dy: 0, blur: 9, color: g.SLOOP_GLOW_COLOR, opacity: 0.55}}}
						: {}),
					...fade,
				},
				name: {text: style.name, ...recipeLabelAttrs.name, x: textShift, ...this.textFill(style, g.NODE_DARK_NAME_TEXT, g.NODE_NAME_TEXT), ...fade},
				machines: {text: style.machines, ...recipeLabelAttrs.machines, x: textShift, ...this.textFill(style, g.NODE_DARK_DETAIL_TEXT, g.NODE_DETAIL_TEXT), ...fade},
				stats: {text: style.stats, ...recipeLabelAttrs.stats, x: textShift, ...this.textFill(style, g.NODE_DARK_STATS_TEXT, g.NODE_STATS_TEXT), ...fade},
				...this.zoomedOutAttrs(
					style.name,
					this.zoomedOutCounts(node),
					size,
					this.hasLeftIcon(node) ? g.TEXT_LEFT_INSET : g.ZOOMED_OUT_NAME_PAD_RIGHT,
					g.ZOOMED_OUT_NAME_PAD_RIGHT,
					style,
					fade,
				),
				machineIcon: {...this.iconAttrs(this.nodeIconFor(node)), ...this.leftIconAttrs(node), ...fade},
				...this.recipeSloopBadges(node, textShift, labelOffset, fade),
				...this.badgeAttrs(style, cornerSloop),
			},
		};
	}

	private subplanMetadata(node: SubplanNode, readOnly: boolean): NodeMetadata
	{
		const g = NodeGeometry;
		const style = this.baseStyleFor(node);
		const size = this.sizeFor(node);
		const ioInset = this.settings.graph().showSubplanItemIcons ? g.SUBPLAN_IO_COLUMN_WIDTH + 4 : g.ZOOMED_OUT_NAME_PAD_RIGHT;
		const attrs: Record<string, Record<string, string | number>> = {
			body: {fill: style.bodyFill, stroke: style.bodyStroke, strokeWidth: g.NODE_STROKE_WIDTH, rx: 5, ry: 5},
			name: {text: this.subplanDisplayName(node), ...this.textFill(style, g.NODE_DARK_NAME_TEXT, g.NODE_NAME_TEXT)},
			stats: {text: this.subplanStats(node), ...this.textFill(style, g.NODE_DARK_STATS_TEXT, g.NODE_STATS_TEXT)},
			...this.zoomedOutAttrs(this.subplanDisplayName(node), [], size, ioInset, ioInset, style, {}),
		};
		this.applySubplanIoIcons(attrs, 'in', node.inputs);
		this.applySubplanIoIcons(attrs, 'out', node.outputs);
		attrs['inMore']['fill'] = this.textFill(style, g.NODE_DARK_STATS_TEXT, g.NODE_STATS_TEXT).fill;
		attrs['outMore']['fill'] = this.textFill(style, g.NODE_DARK_STATS_TEXT, g.NODE_STATS_TEXT).fill;
		if (node.done) {
			Object.values(attrs).forEach(attr => attr['opacity'] = CanvasStyle.DONE_OPACITY);
		}
		Object.assign(attrs, this.badgeAttrs({...style, locked: true}, ''));
		return {
			id: node.id,
			shape: PlannerShapeRegistry.SUBPLAN_NODE,
			zIndex: CanvasZ.NODE_BASE,
			x: node.x,
			y: node.y,
			width: size.width,
			height: size.height,
			ports: this.portsFor(node, readOnly),
			attrs,
		};
	}

	/** The label's own size and the most it may grow go to CSS, which scales it up when the zoom makes it too small to read. */
	private zoomedOutAttrs(
		name: string,
		counts: string[],
		size: BoxSize,
		leftInset: number,
		rightInset: number,
		style: NodeStyle,
		fade: {opacity?: number},
	): Record<string, Record<string, string | number | Record<string, string>>>
	{
		const g = NodeGeometry;
		const scale = this.nodeScale();
		const innerWidth = size.width - (leftInset + rightInset) * scale;
		const label = this.zoomedOutNames.label(
			name,
			counts,
			innerWidth,
			size.height - 2 * g.ZOOMED_OUT_NAME_PAD_Y * scale,
			g.ZOOMED_OUT_NAME_MAX_FONT * scale,
			size.height - 2 * g.ZOOMED_OUT_GROW_PAD * scale,
		);
		// Offsets from the centre: the inherited rect shape already centres every <text> with refX/refY 0.5.
		const x = (leftInset - rightInset) * scale / 2;
		const y = 0;
		const count = label.count;
		return {
			zoomedOut: {
				style: {'--pn-font': String(label.name.fontSize), '--pn-max-scale': label.maxScale.toFixed(3)},
			},
			zoomedOutName: {
				text: label.name.text,
				fontSize: label.name.fontSize,
				lineHeight: `${ZoomedOutNameLayout.LINE_HEIGHT_EM}em`,
				x,
				y: y + label.nameY,
				...this.textFill(style, g.NODE_DARK_NAME_TEXT, g.NODE_NAME_TEXT),
				...fade,
			},
			zoomedOutCount: {
				text: count?.text ?? '',
				fontSize: count?.fontSize ?? 1,
				x,
				y: y + label.countY,
				...this.textFill(style, g.NODE_DARK_DETAIL_TEXT, g.NODE_DETAIL_TEXT),
				...fade,
			},
		};
	}

	/** Longest first; the layout takes the first one that fits under the name. */
	private zoomedOutCounts(node: Node): string[]
	{
		if (node instanceof GeneratorNode) {
			const count = `${Math.ceil(node.amount - 1e-9)}×`;
			return [`${count} ${node.generator.name}`, count];
		}
		if (!(node instanceof RecipeNode)) {
			return [];
		}
		switch (this.settings.graph().machineDisplay) {
			case 'decimal': {
				const clock = this.displayClock(node);
				const machines = `${this.rateFormatter.machineCount(clock > 0 ? node.target * 100 / clock : node.target)}×`;
				return [this.machinesLine(node), `${machines} @ ${this.rateFormatter.clock(clock)}%`, machines];
			}
			case 'percent':
				return [this.machinesLine(node), `${this.rateFormatter.clock(node.target * 100)}%`];
			default: {
				const count = `${Math.ceil(node.amount - 1e-9)}×`;
				return [`${count} ${node.machine.name}`, count];
			}
		}
	}

	private applySubplanIoIcons(attrs: Record<string, Record<string, string | number>>, prefix: 'in' | 'out', ios: NodeIO[]): void
	{
		const g = NodeGeometry;
		const show = this.settings.graph().showSubplanItemIcons;
		const shown = !show ? 0 : (ios.length <= g.SUBPLAN_IO_MAX ? ios.length : g.SUBPLAN_IO_MAX - 1);
		const more = show ? ios.length - shown : 0;
		const rows = shown + (more > 0 ? 1 : 0);
		const scale = this.nodeScale();
		const rowHeight = g.SUBPLAN_IO_ROW_H * scale;
		const top = Math.max(0, (GraphMetrics.SUBPLAN_NODE_HEIGHT * scale - rows * rowHeight) / 2);
		for (let i = 0; i < g.SUBPLAN_IO_MAX; i++) {
			const io = i < shown ? ios[i] : null;
			attrs[`${prefix}${i}`] = {
				...this.iconAttrs(io ? (this.iconUrls.url(io.item.icon, 64) ?? '') : ''),
				y: top + i * rowHeight,
			};
		}
		attrs[`${prefix}More`] = {
			text: more > 0 ? `+${more}` : '',
			display: more > 0 ? 'inline' : 'none',
			y: top + shown * rowHeight + g.SUBPLAN_IO_ICON * scale / 2,
		};
	}

	private portsFor(node: Node, readOnly: boolean): Partial<PortsMetadata>
	{
		if (readOnly) {
			return {};
		}
		const direction = this.graphLayout.resolve(this.planManager.activePlan()?.settings.graph).direction;
		const markup = [
			{tagName: 'circle', selector: 'portBody'},
			{tagName: 'image', selector: 'portIcon'},
		];
		const scale = this.nodeScale();
		const iconSize = PlannerNodePresenter.PORT_ICON_SIZE * scale;
		const attrs = {
			portBody: {
				r: PlannerNodePresenter.PORT_RADIUS * scale,
				magnet: true,
				fill: PlannerNodePresenter.PORT_FILL,
				stroke: PlannerNodePresenter.PORT_STROKE,
				strokeWidth: 1.5,
				class: 'pg-port',
			},
			portIcon: {
				width: iconSize,
				height: iconSize,
				x: -iconSize / 2,
				y: -iconSize / 2,
				class: 'pg-port pg-port-icon',
			},
		};
		return {
			groups: {
				in: {position: this.portPosition(({left: 'left', down: 'top', right: 'right', up: 'bottom'} as const)[direction] ?? 'left', scale), markup, attrs},
				out: {position: this.portPosition(({left: 'right', down: 'bottom', right: 'left', up: 'top'} as const)[direction] ?? 'right', scale), markup, attrs},
			},
			items: [
				...this.portItemsFor(node.inputs, 'in'),
				...this.portItemsFor(node.outputs, 'out'),
			],
		};
	}

	/** Ports stay clear of the corner badges (badge radius + port radius + a small gap from each corner). */
	private portPosition(side: 'left' | 'right' | 'top' | 'bottom', scale: number): {name: string; args: Record<string, string | number>}
	{
		const portRadius = PlannerNodePresenter.PORT_RADIUS * scale;
		return {
			name: InsetSidePortLayout.NAME,
			args: {
				side,
				inset: (NodeGeometry.BADGE_RADIUS + 3) * scale + portRadius,
				minSpacing: 2 * portRadius + 4 * scale,
			},
		};
	}

	private portItemsFor(ios: NodeIO[], group: 'in' | 'out'): PortMetadata[]
	{
		const seen = new Set<string>();
		const items: PortMetadata[] = [];
		ios.forEach(io => {
			if (seen.has(io.item.className)) {
				return;
			}
			seen.add(io.item.className);
			items.push({
				id: PortIds.of(group, io.item.className),
				group,
				attrs: {portIcon: this.iconAttrs(this.iconUrls.url(io.item.icon, 64) ?? '')},
			});
		});
		return items;
	}

	/** Never faded: a done node keeps its badges readable. */
	private badgeAttrs(style: NodeStyle, sloopIcon: string): Record<string, Record<string, string>>
	{
		const shown = (on: boolean): {display: string} => ({display: on ? 'inline' : 'none'});
		const r = PlannerShapeRegistry;
		return {
			[r.BADGE_LOCK]: shown(style.locked),
			[r.BADGE_WARNING]: shown(style.warning),
			[r.BADGE_DONE]: shown(style.done),
			[r.BADGE_SLOOP]: shown(sloopIcon !== ''),
			[r.BADGE_SLOOP_ICON]: {'xlink:href': sloopIcon},
		};
	}

	private iconAttrs(uri: string): {'xlink:href': string; display: string}
	{
		return {'xlink:href': uri, display: uri ? 'inline' : 'none'};
	}

	private nodeIconFor(node: Node): string
	{
		const graph = this.settings.graph();
		let hash: string | null = null;
		if (node instanceof RecipeNode) {
			hash = graph.showNodeBuildingIcons ? node.machine.icon : null;
		} else if (node instanceof GeneratorNode) {
			hash = graph.showNodeBuildingIcons ? node.generator.icon : null;
		} else if (node instanceof AugmenterNode) {
			hash = graph.showNodeBuildingIcons ? node.building.icon : null;
		} else if (node instanceof SinkNode) {
			hash = null;
		} else if (node instanceof ItemAmountNode) {
			hash = graph.showNodeItemIcons ? node.item.icon : null;
		}
		return this.iconUrls.url(hash, 64) ?? '';
	}

	private subplanDisplayName(node: SubplanNode): string
	{
		const plan = this.planManager.plans().find(candidate => candidate.id === node.subplanId);
		return plan ? this.planNames.displayName(plan) : node.getDisplayName();
	}

	private hasLeftIcon(node: Node): boolean
	{
		return this.nodeIconFor(node) !== '';
	}

	private leftIconAttrs(node: Node): Record<string, number> | Record<string, never>
	{
		if (!this.hasLeftIcon(node)) {
			return {};
		}
		const scale = this.nodeScale();
		return {
			refY: 0.5,
			y: -NodeGeometry.LEFT_ICON_SIZE * scale / 2,
			x: NodeGeometry.LEFT_ICON_X * scale,
			width: NodeGeometry.LEFT_ICON_SIZE * scale,
			height: NodeGeometry.LEFT_ICON_SIZE * scale,
		};
	}

	private recipeSloopBadges(node: Node, textShift: number, labelOffset: number, fade: {opacity?: number}): Record<string, Record<string, string | number>>
	{
		if (!(node instanceof RecipeNode) || this.singleLineMachines()) {
			return {};
		}
		const url = this.sloopIconFor(node);
		if (!url) {
			return {};
		}
		const g = NodeGeometry;
		const scale = this.nodeScale();
		const badges: Record<string, Record<string, string | number>> = {};
		node.groups.forEach((group, i) => {
			if (group.sloops <= 0 || i >= g.STAT_SLOOP_MAX_LINES) {
				return;
			}
			const lineWidth = this.groupStatLine(group).length * g.RECIPE_STATS_CHAR_WIDTH * scale;
			badges[`statSloop${i}`] = {
				'xlink:href': url,
				display: 'inline',
				x: textShift + lineWidth / 2 + g.STAT_SLOOP_GAP * scale,
				y: (g.RECIPE_STATS_Y + i * g.RECIPE_STATS_LINE_HEIGHT + g.STAT_SLOOP_CENTER_OFFSET - g.STAT_SLOOP_SIZE / 2) * scale + labelOffset,
				...fade,
			};
		});
		return badges;
	}

	private sloopIconFor(node: Node): string
	{
		if (!(node instanceof RecipeNode) || !node.groups.some(group => group.sloops > 0)) {
			return '';
		}
		const hash = this.versionManager.activeVersionData()?.iconForClassName(SpecialClasses.SomersloopItem) ?? null;
		return this.iconUrls.url(hash, 64) ?? '';
	}

	private singleLineMachines(): boolean
	{
		const display = this.settings.graph().machineDisplay;
		return display === 'decimal' || display === 'percent';
	}

	private baseSizeFor(node: Node): BoxSize
	{
		if (node instanceof SubplanNode) {
			return this.subplanSize(node);
		}
		if (node instanceof RecipeNode) {
			const stats = this.recipeStats(node);
			const sloopExtra = stats !== '' && node.groups.some(group => group.sloops > 0) ? NodeGeometry.STAT_SLOOP_SIZE + NodeGeometry.STAT_SLOOP_GAP : 0;
			const padding = this.hasLeftIcon(node) ? NodeGeometry.TEXT_LEFT_INSET + NodeGeometry.TEXT_RIGHT_PAD : NodeGeometry.RECIPE_TEXT_PADDING_X;
			return this.statLinesSize(node.getDisplayName(), this.machinesLine(node), stats, sloopExtra, padding);
		}
		if (node instanceof SinkNode) {
			return this.statLinesSize(node.getDisplayName(), this.sinkPointsLine(node), this.sinkStats(node));
		}
		if (this.hasLeftIcon(node)) {
			const style = this.baseStyleFor(node);
			const textWidth = Math.max(
				style.name.length * NodeGeometry.NODE_NAME_CHAR_WIDTH,
				style.stats.length * NodeGeometry.RECIPE_STATS_CHAR_WIDTH,
			);
			const width = Math.min(NodeGeometry.RECIPE_MAX_WIDTH, Math.max(GraphMetrics.NODE_WIDTH, Math.ceil(NodeGeometry.TEXT_LEFT_INSET + textWidth + NodeGeometry.TEXT_RIGHT_PAD)));
			return {width, height: GraphMetrics.NODE_HEIGHT};
		}
		return {width: GraphMetrics.NODE_WIDTH, height: GraphMetrics.NODE_HEIGHT};
	}

	private subplanSize(node: SubplanNode): BoxSize
	{
		const textWidth = Math.max(
			this.subplanDisplayName(node).length * NodeGeometry.SUBPLAN_NAME_CHAR_WIDTH,
			this.subplanStats(node).length * NodeGeometry.SUBPLAN_STATS_CHAR_WIDTH,
		);
		const hasIoIcons = this.settings.graph().showSubplanItemIcons && (node.inputs.length > 0 || node.outputs.length > 0);
		const padding = hasIoIcons ? NodeGeometry.SUBPLAN_IO_COLUMN_WIDTH * 2 : NodeGeometry.RECIPE_TEXT_PADDING_X;
		return {
			width: Math.min(NodeGeometry.SUBPLAN_MAX_WIDTH, Math.max(GraphMetrics.SUBPLAN_NODE_WIDTH, Math.ceil(textWidth + padding))),
			height: GraphMetrics.SUBPLAN_NODE_HEIGHT,
		};
	}

	private statLinesSize(name: string, boldLine: string, stats: string, statsExtra = 0, horizontalPadding = NodeGeometry.RECIPE_TEXT_PADDING_X): BoxSize
	{
		const g = NodeGeometry;
		const lines = stats === '' ? [] : stats.split('\n');
		const height = Math.max(GraphMetrics.NODE_HEIGHT, g.RECIPE_STATS_Y + g.RECIPE_STATS_LINE_HEIGHT * lines.length + g.RECIPE_BOTTOM_PADDING);
		const textWidth = Math.max(
			name.length * g.RECIPE_NAME_CHAR_WIDTH,
			boldLine.length * g.RECIPE_BOLD_CHAR_WIDTH,
			...lines.map(line => line.length * g.RECIPE_STATS_CHAR_WIDTH + statsExtra),
		);
		const width = Math.min(g.RECIPE_MAX_WIDTH, Math.max(GraphMetrics.NODE_WIDTH, Math.ceil(textWidth + horizontalPadding)));
		return {width, height};
	}

	private baseStyleFor(node: Node): NodeStyle
	{
		const accent = this.accentColor(node);
		const fill = NodeFillResolver.fill(accent, this.settings.graph().nodeFillAmount);
		const colors = node.done
			? {bodyFill: NodeGeometry.DONE_FILL, bodyStroke: NodeGeometry.DONE_STROKE, darkText: false, whiteText: false}
			: {bodyFill: fill, bodyStroke: accent, darkText: NodeFillResolver.needsDarkText(fill), whiteText: NodeFillResolver.needsWhiteText(fill)};
		const shared = {...colors, name: node.getDisplayName(), locked: false, done: node.done, warning: false};

		if (node instanceof SubplanNode) {
			return {...shared, stats: this.subplanStats(node), machines: ''};
		}
		if (node instanceof RecipeNode) {
			return {...shared, stats: this.recipeStats(node), machines: this.machinesLine(node)};
		}
		if (node instanceof GeneratorNode) {
			return {...shared, stats: this.generatorStats(node), machines: ''};
		}
		if (node instanceof AugmenterNode) {
			return {...shared, stats: this.augmenterStats(node), machines: ''};
		}
		if (node instanceof SinkNode) {
			return {...shared, machines: this.sinkPointsLine(node), stats: this.sinkStats(node)};
		}
		if (node instanceof MineNode) {
			return {...shared, stats: this.ioStats('Resource', node.amount, node.item), machines: ''};
		}
		if (node instanceof InputNode) {
			return {...shared, stats: this.ioStats('Input', node.amount, node.item), machines: ''};
		}
		if (node instanceof ProductNode) {
			return {...shared, stats: this.ioStats('Product', node.amount, node.item), machines: ''};
		}
		if (node instanceof ByproductNode) {
			return {...shared, stats: this.ioStats('Byproduct', node.amount, node.item), machines: ''};
		}
		return {...shared, name: '?', machines: '', stats: this.rateFormatter.amount(node.amount)};
	}

	private accentColor(node: Node): string
	{
		const colors = this.settings.graph().nodeAccentColors;
		if (node instanceof RecipeNode) {
			const custom = this.planManager.activePlan()?.settings.graph?.machineColors?.[node.machine.className];
			return custom ?? colors.recipe;
		}
		if (node instanceof GeneratorNode) return colors.generator;
		if (node instanceof AugmenterNode) return colors.augmenter;
		if (node instanceof SinkNode) return colors.sink;
		if (node instanceof MineNode) return colors.mine;
		if (node instanceof InputNode) return colors.input;
		if (node instanceof ProductNode) return colors.product;
		if (node instanceof ByproductNode) return colors.byproduct;
		if (node instanceof SubplanNode) return colors.subplan;
		return '#666666';
	}

	/** Always explicit, so an in-place attr update never keeps the previous tone. */
	private textFill(style: NodeStyle, dark: string, light: string): {fill: string}
	{
		if (style.darkText) {
			return {fill: dark};
		}
		return {fill: style.whiteText ? NodeGeometry.NODE_NAME_TEXT : light};
	}

	private generatorStats(node: GeneratorNode): string
	{
		const clock = node.clockSpeed === 100 ? '' : ` @ ${this.rateFormatter.clock(node.clockSpeed)}%`;
		return `${this.rateFormatter.amount(node.amount)}×${clock} (${node.fuel.item.name}) - ${this.rateFormatter.power(node.powerProduction())}`;
	}

	private augmenterStats(node: AugmenterNode): string
	{
		const extra = node.extraPower();
		const boosted = node.boosted > 0 ? ` (${this.rateFormatter.amount(node.boosted)} boosted)` : '';
		return `${this.rateFormatter.amount(node.amount)}×${boosted} - `
			+ `+${this.rateFormatter.power(extra.flatBonus)} and +${this.rateFormatter.percent(extra.multiplier - 1)}`;
	}

	private ioStats(role: string, amount: number, item: Item): string
	{
		return `${role} · ${this.rateFormatter.rate(amount, item)}`;
	}

	private subplanStats(node: SubplanNode): string
	{
		if (node.idle) {
			return 'Subplan - not used';
		}
		const built = node.buildCount > 1 ? `${node.buildCount}× - ` : '';
		if (node.inputs.length === 0 && node.outputs.length === 0) {
			return `Subplan - ${built}empty`;
		}
		const totals = this.breakdown.subplanTotals(node.subplanId);
		const builds = node.builds();
		const net = (totals.consumption - totals.production) * builds;
		const power = net >= 0 ? this.rateFormatter.power(net) : `+${this.rateFormatter.power(-net)}`;
		return `Subplan - ${built}${this.rateFormatter.machineCount(totals.machines * builds)} machines - ${power}`;
	}

	private machinesLine(node: RecipeNode): string
	{
		switch (this.settings.graph().machineDisplay) {
			case 'decimal': {
				const clock = this.displayClock(node);
				const machines = clock > 0 ? node.target * 100 / clock : node.target;
				return `${this.rateFormatter.machineCount(machines)}× ${node.machine.name} @ ${this.rateFormatter.clock(clock)}%`;
			}
			case 'percent':
				// target is in machines at 100% clock.
				return `${this.rateFormatter.clock(node.target * 100)}% ${node.machine.name}`;
			case 'groups-only':
				return node.machine.name;
			default:
				return `${Math.ceil(node.amount - 1e-9)}× ${node.machine.name}`;
		}
	}

	private displayClock(node: RecipeNode): number
	{
		const settings = this.planManager.activePlan()?.settings;
		const planClock = settings ? this.clockSpeeds.forRecipeIn(settings, node.recipe, node.machine) : null;
		return planClock ?? node.groups[0]?.clockSpeed ?? 100;
	}

	private recipeStats(node: RecipeNode): string
	{
		if (this.singleLineMachines()) {
			return '';
		}
		return node.groups.map(group => this.groupStatLine(group)).join('\n');
	}

	private labelBlockOffset(stats: string, height: number): number
	{
		const g = NodeGeometry;
		const lines = stats === '' ? 0 : stats.split('\n').length;
		const naturalHeight = (g.RECIPE_STATS_Y + g.RECIPE_STATS_LINE_HEIGHT * lines + g.RECIPE_BOTTOM_PADDING) * this.nodeScale();
		return Math.max(0, (height - naturalHeight) / 2);
	}

	/** The somersloop icon is drawn separately (recipeSloopBadges). */
	private groupStatLine(group: MachineGroup): string
	{
		const sloops = group.sloops > 0 ? ` +${group.sloops}` : '';
		return `${group.machines} @ ${this.rateFormatter.clock(group.clockSpeed)}%${sloops}`;
	}

	private sinkPointsLine(node: SinkNode): string
	{
		return `${this.rateFormatter.amount(node.sinkPoints())} points/min`;
	}

	private sinkStats(node: SinkNode): string
	{
		return `${this.rateFormatter.rate(node.amount, node.item)} ${node.item.name}`;
	}

}
