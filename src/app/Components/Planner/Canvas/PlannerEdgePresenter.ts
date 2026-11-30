import {Injectable} from '@angular/core';
import type {Edge as X6Edge} from '@antv/x6';
import type {EdgeMetadata} from '@antv/x6/lib/model/edge';
import {BoxSize} from '@src/Components/Planner/Canvas/BoxSize';
import {CanvasClasses} from '@src/Components/Planner/Canvas/CanvasClasses';
import {CanvasIcons} from '@src/Components/Planner/Canvas/CanvasIcons';
import {CanvasStyle} from '@src/Components/Planner/Canvas/CanvasStyle';
import {CanvasZ} from '@src/Components/Planner/Canvas/CanvasZ';
import {EdgeLabelText} from '@src/Components/Planner/Canvas/EdgeLabelText';
import {PlannerNodePresenter} from '@src/Components/Planner/Canvas/PlannerNodePresenter';
import {IconUrlService} from '@src/Model/Data/IconUrlService';
import {VersionManager} from '@src/Model/Data/VersionManager';
import {KeyedGroups} from '@src/Model/KeyedGroups';
import {Graph} from '@src/Model/Planner/Graph/Graph';
import {GraphEdge} from '@src/Model/Planner/Graph/GraphEdge';
import {GraphPoint} from '@src/Model/Planner/Graph/GraphPoint';
import {RateFormatter} from '@src/Model/RateFormatter';
import {EdgeColorResolver} from '@src/Model/Settings/EdgeColorResolver';
import {NodeFillResolver} from '@src/Model/Settings/NodeFillResolver';
import {SettingsManager} from '@src/Model/Settings/SettingsManager';

@Injectable({providedIn: 'root'})
export class PlannerEdgePresenter
{

	private static readonly LABEL_CHAR_WIDTH = 7.4;
	private static readonly LABEL_NAME_CHAR_WIDTH = 7.9;
	private static readonly LABEL_PADDING_X = 20;
	private static readonly LABEL_HEIGHT = 46;
	private static readonly LABEL_FONT_SIZE = 13;
	private static readonly LABEL_NAME_FONT_SIZE = 14;
	private static readonly LABEL_NAME_Y = -9;
	private static readonly LABEL_RATE_Y = 11;
	// Each connection label gets its own layout column as wide as its widest label, so long names wrap to keep columns narrow.
	private static readonly LABEL_NAME_WRAP_WIDTH = 102;
	private static readonly LABEL_NAME_LINE_HEIGHT = 17;
	private static readonly EDGE_ICON_SIZE = 24;
	private static readonly EDGE_ICON_GAP = 4;
	private static readonly ZOOMED_OUT_EDGE_ICON_PAD = 4;
	private static readonly EDGE_DONE_ICON_SIZE = 16;
	private static readonly PARALLEL_EDGE_GAP = 40;
	// Pill, darker than the canvas, edge-coloured outline: nodes are lighter than the canvas with square-ish corners.
	private static readonly LABEL_BOX_FILL = '#08111c';
	private static readonly LABEL_BOX_PILL_PAD = 6;
	private static readonly LABEL_TEXT_FILL = '#dde4ef';
	private static readonly LABEL_DARK_TEXT_FILL = '#0b1520';
	private static readonly LABEL_BOX_RADIUS = 4;
	/** Dark replacement for x6's white default label, shown when a label attr fails to apply; drawn edges use the colour from the settings. */
	private static readonly DEFAULT_LABEL = {
		markup: [
			{tagName: 'rect', selector: 'body'},
			{tagName: 'text', selector: 'label'},
		],
		attrs: {
			text: {
				fill: PlannerEdgePresenter.LABEL_TEXT_FILL,
				fontSize: 14,
				textAnchor: 'middle',
				textVerticalAnchor: 'middle',
				pointerEvents: 'none',
			},
			rect: {
				ref: 'label',
				fill: PlannerEdgePresenter.LABEL_BOX_FILL,
				stroke: EdgeColorResolver.DEFAULT_COLOR,
				strokeWidth: CanvasStyle.LABEL_BOX_STROKE_WIDTH,
				rx: PlannerEdgePresenter.LABEL_BOX_RADIUS,
				ry: PlannerEdgePresenter.LABEL_BOX_RADIUS,
				refWidth: 1,
				refHeight: 1,
				refX: 0,
				refY: 0,
			},
		},
		position: {distance: 0.5},
	};

	public constructor(
		private readonly versionManager: VersionManager,
		private readonly iconUrls: IconUrlService,
		private readonly rateFormatter: RateFormatter,
		private readonly settings: SettingsManager,
		private readonly nodes: PlannerNodePresenter,
	)
	{
	}

	public metadata(edge: GraphEdge, id: string, offset: GraphPoint | undefined): EdgeMetadata
	{
		const e = PlannerEdgePresenter;
		const label = this.label(edge);
		const size = this.labelSize(label);
		const graphSettings = this.settings.graph();
		const hasIcon = label.iconUrl !== null && graphSettings.showEdgeItemIcons;
		const scale = graphSettings.edgeScale;
		const textShift = hasIcon ? (e.EDGE_ICON_SIZE + e.EDGE_ICON_GAP) * scale / 2 : 0;
		const showBox = graphSettings.showEdgeLabelBoxes;
		// Only labels with an icon swap to it when zoomed out; text-only labels keep their text.
		const detailClass = hasIcon ? CanvasClasses.EDGE_DETAIL : '';
		const zoomedOutIconSize = (e.LABEL_HEIGHT - 2 * e.ZOOMED_OUT_EDGE_ICON_PAD) * scale;
		const wrapShift = (label.name.split('\n').length - 1) * e.LABEL_NAME_LINE_HEIGHT / 2;
		const boxPad = showBox ? e.LABEL_BOX_PILL_PAD * scale : 0;
		const textFill = showBox && NodeFillResolver.needsDarkText(this.labelBoxFill()) ? e.LABEL_DARK_TEXT_FILL : e.LABEL_TEXT_FILL;
		const fade = edge.done ? {opacity: CanvasStyle.DONE_OPACITY} : {};
		const doneIconSize = e.EDGE_DONE_ICON_SIZE * scale;
		const anchor = offset ? {name: 'center', args: {dx: offset.x, dy: offset.y}} : undefined;

		return {
			id,
			zIndex: CanvasZ.EDGE_BASE,
			source: anchor ? {cell: edge.sourceId, anchor} : edge.sourceId,
			target: anchor ? {cell: edge.targetId, anchor} : edge.targetId,
			attrs: {
				line: {
					class: CanvasClasses.EDGE_LINE,
					stroke: this.color(),
					strokeWidth: this.width(),
					targetMarker: {name: 'classic', size: graphSettings.edgeArrowSize},
					...fade,
				},
			},
			defaultLabel: e.DEFAULT_LABEL,
			labels: [{
				markup: [
					{tagName: 'rect', selector: 'rect'},
					{tagName: 'image', selector: 'icon'},
					{tagName: 'text', selector: 'name'},
					{tagName: 'text', selector: 'rate'},
					{tagName: 'image', selector: 'zoomedOutIcon'},
					{tagName: 'image', selector: 'done'},
				],
				position: {distance: edge.labelDistance ?? 0.5},
				attrs: {
					name: {
						text: label.name,
						class: detailClass,
						fill: textFill,
						fontSize: e.LABEL_NAME_FONT_SIZE * scale,
						fontWeight: 'bold',
						textAnchor: 'middle',
						textVerticalAnchor: 'middle',
						x: textShift,
						y: e.LABEL_NAME_Y * scale,
						lineHeight: e.LABEL_NAME_LINE_HEIGHT * scale,
						...fade,
					},
					rate: {
						text: label.rate,
						class: detailClass,
						fill: textFill,
						fontSize: e.LABEL_FONT_SIZE * scale,
						textAnchor: 'middle',
						textVerticalAnchor: 'middle',
						x: textShift,
						y: (e.LABEL_RATE_Y + wrapShift) * scale,
						...fade,
					},
					icon: hasIcon
						? {
							class: detailClass,
							'xlink:href': label.iconUrl,
							width: e.EDGE_ICON_SIZE * scale,
							height: e.EDGE_ICON_SIZE * scale,
							x: -size.width / 2 + 6 * scale,
							y: -e.EDGE_ICON_SIZE * scale / 2,
							...fade,
						}
						: {'xlink:href': '', width: 0, height: 0},
					zoomedOutIcon: hasIcon
						? {
							class: CanvasClasses.EDGE_ZOOMED_OUT_ICON,
							'xlink:href': label.iconUrl,
							width: zoomedOutIconSize,
							height: zoomedOutIconSize,
							x: -zoomedOutIconSize / 2,
							y: -zoomedOutIconSize / 2,
							display: 'none',
							...fade,
						}
						: {'xlink:href': '', width: 0, height: 0, display: 'none'},
					// Not faded, like the node check, and on the box's corner so it reads as a badge of the label.
					done: edge.done
						? {
							'xlink:href': CanvasIcons.DONE,
							width: doneIconSize,
							height: doneIconSize,
							x: size.width / 2 + boxPad - doneIconSize * 0.6,
							y: -size.height / 2 - doneIconSize * 0.4,
						}
						: {'xlink:href': '', width: 0, height: 0},
					// Sized explicitly: the default rect follows the text bbox, which drifts with font metrics and load timing. Hidden stays transparent to keep the hit area.
					rect: {
						class: showBox ? `${CanvasClasses.LABEL_HIT} ${CanvasClasses.LABEL_BOX}` : CanvasClasses.LABEL_HIT,
						ref: null,
						refX: null,
						refY: null,
						refWidth: null,
						refHeight: null,
						x: -size.width / 2 - boxPad,
						y: -size.height / 2,
						width: size.width + boxPad * 2,
						height: size.height,
						fill: showBox ? this.labelBoxFill() : 'transparent',
						stroke: showBox ? this.labelBoxBorder() : 'none',
						strokeWidth: showBox ? CanvasStyle.LABEL_BOX_STROKE_WIDTH : 0,
						rx: size.height / 2,
						ry: size.height / 2,
						...fade,
					},
				},
			}],
			...(edge.vertices && edge.vertices.length > 0 ? {
				vertices: [...edge.vertices],
				router: {name: 'normal'},
				connector: {name: 'normal'},
			} : {}),
		};
	}

	public label(edge: GraphEdge): EdgeLabelText
	{
		const item = this.versionManager.activeItem(edge.itemClassName);
		return {
			name: this.wrapLabelName(item?.name ?? edge.itemClassName),
			rate: this.rateFormatter.rate(edge.amount, item),
			iconUrl: this.iconUrls.url(item?.icon ?? null, 64),
		};
	}

	public labelSize(label: EdgeLabelText): BoxSize
	{
		const e = PlannerEdgePresenter;
		const nameLines = label.name.split('\n');
		const textWidth = Math.max(...nameLines.map(line => line.length * e.LABEL_NAME_CHAR_WIDTH), label.rate.length * e.LABEL_CHAR_WIDTH);
		const iconWidth = label.iconUrl ? e.EDGE_ICON_SIZE + e.EDGE_ICON_GAP : 0;
		const scale = this.settings.graph().edgeScale;
		return {
			width: (textWidth + e.LABEL_PADDING_X + iconWidth) * scale,
			height: (e.LABEL_HEIGHT + (nameLines.length - 1) * e.LABEL_NAME_LINE_HEIGHT) * scale,
		};
	}

	public applyHighlight(edge: X6Edge, highlighted: boolean): void
	{
		edge.attr('line/stroke', highlighted ? CanvasStyle.SELECTED_STROKE : this.color());
		edge.attr('line/strokeWidth', highlighted ? this.width() + CanvasStyle.SELECTED_EDGE_EXTRA_WIDTH : this.width());
		edge.attr('line/class', highlighted ? `${CanvasClasses.EDGE_LINE} ${CanvasClasses.EDGE_HIGHLIGHT}` : CanvasClasses.EDGE_LINE);

		if (!this.settings.graph().showEdgeLabelBoxes || !edge.getLabelAt(0)) {
			return;
		}
		edge.prop('labels/0/attrs/rect/stroke', highlighted ? CanvasStyle.SELECTED_STROKE : this.labelBoxBorder());
		edge.prop('labels/0/attrs/rect/strokeWidth', highlighted ? CanvasStyle.LABEL_BOX_HIGHLIGHT_STROKE_WIDTH : CanvasStyle.LABEL_BOX_STROKE_WIDTH);
		edge.prop('labels/0/attrs/rect/class', highlighted
			? `${CanvasClasses.LABEL_HIT} ${CanvasClasses.LABEL_BOX} ${CanvasClasses.LABEL_BOX_HIGHLIGHT}`
			: `${CanvasClasses.LABEL_HIT} ${CanvasClasses.LABEL_BOX}`);
	}

	/** The hover look is CSS (see styles.scss), so it reads the configured colour and width from here. */
	public applyCssVariables(container: HTMLElement): void
	{
		container.style.setProperty('--pg-edge-hover', EdgeColorResolver.hover(this.color()));
		container.style.setProperty('--pg-label-box-hover', EdgeColorResolver.hover(this.labelBoxBorder()));
		container.style.setProperty('--pg-edge-hover-width', `${this.width() + CanvasStyle.SELECTED_EDGE_EXTRA_WIDTH}px`);
	}

	/**
	 * Straight connections between the same two nodes are fanned out side by side. The perpendicular comes from the
	 * lower-id-first orientation so both directions split to opposite sides; sorted so edges keep their side across re-renders.
	 */
	public parallelOffsets(graph: Graph): Map<GraphEdge, GraphPoint>
	{
		const centers = new Map<string, GraphPoint>();
		graph.nodes.forEach(node => {
			const size = this.nodes.sizeFor(node);
			centers.set(node.id, {x: node.x + size.width / 2, y: node.y + size.height / 2});
		});

		const groups = KeyedGroups.group(graph.edges, edge => {
			if (edge.vertices && edge.vertices.length > 0) {
				return null;
			}
			return edge.sourceId < edge.targetId
				? `${edge.sourceId}|${edge.targetId}`
				: `${edge.targetId}|${edge.sourceId}`;
		});

		const offsets = new Map<GraphEdge, GraphPoint>();
		groups.forEach(group => {
			if (group.length < 2) {
				return;
			}
			const [lowId, highId] = [group[0].sourceId, group[0].targetId].sort();
			const a = centers.get(lowId);
			const b = centers.get(highId);
			if (!a || !b) {
				return;
			}
			const length = Math.hypot(b.x - a.x, b.y - a.y);
			if (length < 1) {
				return;
			}
			const perpX = -(b.y - a.y) / length;
			const perpY = (b.x - a.x) / length;
			group.sort((e1, e2) => `${e1.sourceId}|${e1.itemClassName}`.localeCompare(`${e2.sourceId}|${e2.itemClassName}`));
			group.forEach((edge, i) => {
				const delta = (i - (group.length - 1) / 2) * PlannerEdgePresenter.PARALLEL_EDGE_GAP;
				offsets.set(edge, {x: perpX * delta, y: perpY * delta});
			});
		});
		return offsets;
	}

	public color(): string
	{
		return this.settings.graph().edgeColor;
	}

	public width(): number
	{
		return this.settings.graph().edgeWidth;
	}

	public labelBoxBorder(): string
	{
		return this.settings.graph().edgeLabelBoxBorder ?? this.color();
	}

	private labelBoxFill(): string
	{
		return this.settings.graph().edgeLabelBoxFill;
	}

	private wrapLabelName(name: string): string
	{
		if (name.length * PlannerEdgePresenter.LABEL_NAME_CHAR_WIDTH <= PlannerEdgePresenter.LABEL_NAME_WRAP_WIDTH) {
			return name;
		}
		const words = name.split(' ');
		let best = name;
		let bestLongest = name.length;
		for (let split = 1; split < words.length; split++) {
			const first = words.slice(0, split).join(' ');
			const second = words.slice(split).join(' ');
			const longest = Math.max(first.length, second.length);
			if (longest < bestLongest) {
				best = `${first}\n${second}`;
				bestLongest = longest;
			}
		}
		return best;
	}

}
