/** Base sizes in px at node scale 1; drawing multiplies them by the scale. Text widths are estimates per character. */
export class NodeGeometry
{

	public static readonly NODE_ICON_SIZE = 30;
	public static readonly LEFT_ICON_SIZE = 40;
	public static readonly LEFT_ICON_X = 12;
	public static readonly TEXT_LEFT_INSET = NodeGeometry.LEFT_ICON_X + NodeGeometry.LEFT_ICON_SIZE + 6;
	public static readonly TEXT_RIGHT_PAD = 16;
	public static readonly TEXT_SHIFT = (NodeGeometry.TEXT_LEFT_INSET - NodeGeometry.TEXT_RIGHT_PAD) / 2;
	public static readonly SLOOP_GLOW_COLOR = '#c56cf0';
	public static readonly CORNER_INSET = 5;
	public static readonly DONE_FILL = '#1b212a';
	public static readonly DONE_STROKE = '#525e6c';
	public static readonly WARNING_STROKE = '#d4663f';

	public static readonly BADGE_RADIUS = 10;
	public static readonly BADGE_ICON_SIZE = 12;
	public static readonly BADGE_SLOOP_ICON_SIZE = 17;
	public static readonly BADGE_STROKE_WIDTH = 1.5;
	public static readonly BADGE_FILL = '#16202b';
	public static readonly BADGE_LOCK_STROKE = '#d9a63a';
	public static readonly BADGE_DONE_STROKE = '#4caf50';
	public static readonly BADGE_WARNING_STROKE = '#e5734f';
	public static readonly BADGE_SLOOP_STROKE = '#c56cf0';

	public static readonly SUBPLAN_IO_MAX = 5;
	public static readonly SUBPLAN_IO_ICON = 20;
	public static readonly SUBPLAN_IO_COLUMN_WIDTH = 36;
	public static readonly SUBPLAN_IO_ROW_H = 20;
	public static readonly SUBPLAN_IO_TOP = 40;
	public static readonly SUBPLAN_MORE_Y = NodeGeometry.SUBPLAN_IO_TOP + (NodeGeometry.SUBPLAN_IO_MAX - 1) * NodeGeometry.SUBPLAN_IO_ROW_H + NodeGeometry.SUBPLAN_IO_ICON / 2;

	public static readonly NODE_STROKE_WIDTH = 1.5;
	// Dark fallbacks: x6's `rect` defaults (white body, black text) show whenever a per-node attr fails to apply.
	public static readonly NODE_FALLBACK_FILL = '#1e2d3b';
	public static readonly NODE_FALLBACK_STROKE = '#5c718a';
	public static readonly NODE_FALLBACK_TEXT = '#f4f7fb';
	public static readonly NODE_NAME_TEXT = '#ffffff';
	public static readonly NODE_DETAIL_TEXT = '#eef2f8';
	public static readonly NODE_STATS_TEXT = '#d6dfea';
	// Swapped in on fills too light for white text, such as solid yellow.
	public static readonly NODE_DARK_NAME_TEXT = '#0b1520';
	public static readonly NODE_DARK_DETAIL_TEXT = '#142130';
	public static readonly NODE_DARK_STATS_TEXT = '#22303f';
	public static readonly NODE_FONT_SIZE = 13;
	public static readonly NODE_NAME_FONT_SIZE = 14;
	public static readonly NODE_NAME_CHAR_WIDTH = 8.75;
	public static readonly SUBPLAN_NAME_FONT_SIZE = 18;
	public static readonly SUBPLAN_NAME_CHAR_WIDTH = 9.8;
	public static readonly SUBPLAN_STATS_CHAR_WIDTH = 7.4;
	public static readonly SUBPLAN_MAX_WIDTH = 520;

	public static readonly ZOOMED_OUT_NAME_MAX_FONT = 24;
	public static readonly ZOOMED_OUT_NAME_PAD_Y = 8;
	public static readonly ZOOMED_OUT_NAME_PAD_RIGHT = 26;
	public static readonly ZOOMED_OUT_GROW_PAD = 3;

	public static readonly RECIPE_NAME_Y = 18;
	public static readonly RECIPE_NAME_FONT_SIZE = 16;
	public static readonly RECIPE_MACHINES_Y = 38;
	public static readonly RECIPE_STATS_Y = 50;
	public static readonly RECIPE_STATS_LINE_HEIGHT = 17;
	public static readonly RECIPE_BOTTOM_PADDING = 10;
	public static readonly RECIPE_MAX_WIDTH = 360;
	public static readonly RECIPE_NAME_CHAR_WIDTH = 9.8;
	public static readonly RECIPE_BOLD_CHAR_WIDTH = 8.1;
	public static readonly RECIPE_STATS_CHAR_WIDTH = 7.4;
	public static readonly RECIPE_TEXT_PADDING_X = 30;
	public static readonly STAT_SLOOP_SIZE = 12;
	// Negative: the somersloop icon has ~25% transparent padding per side.
	public static readonly STAT_SLOOP_GAP = -1;
	public static readonly STAT_SLOOP_MAX_LINES = 8;
	// Measured from the rendered text box.
	public static readonly STAT_SLOOP_CENTER_OFFSET = 5.5;

}
