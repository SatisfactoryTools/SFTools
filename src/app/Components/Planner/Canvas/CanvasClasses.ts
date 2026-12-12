/** CSS classes the canvas sets; their looks live in styles.scss. */
export class CanvasClasses
{

	public static readonly ZOOMED_OUT_NODES = 'pg-zoomed-out-nodes';
	public static readonly ZOOMED_OUT_EDGES = 'pg-zoomed-out-edges';
	public static readonly TINY_EDGE_TEXT = 'pg-tiny-edge-text';
	public static readonly EDGE_DETAIL = 'pg-edge-detail';
	public static readonly EDGE_ZOOMED_OUT_ICON = 'pg-edge-zoomed-out-icon';
	// The highlight class opts an edge out of the hover look.
	public static readonly EDGE_LINE = 'pg-edge-line';
	public static readonly EDGE_HOVER = 'pg-edge-hovered';
	public static readonly EDGE_HIGHLIGHT = 'pg-edge-highlighted';
	public static readonly LABEL_BOX = 'pg-label-box';
	public static readonly LABEL_BOX_HIGHLIGHT = 'pg-label-box-highlighted';
	// On every label rect, boxed or not: the hover outline and the drag hit test go through it.
	public static readonly LABEL_HIT = 'pg-label-hit';
	public static readonly LABEL_HOVER = 'pg-label-hovered';
	public static readonly LABEL_GRAB = 'pg-label-grab';
	public static readonly LABEL_DRAGGING = 'pg-label-dragging';
	// x6's vertices tool draws a transparent copy of the hovered edge's path above every cell to catch new corners.
	public static readonly VERTEX_PATH = 'x6-edge-tool-vertex-path';
	public static readonly VERTEX_HANDLE = 'x6-edge-tool-vertex';

}
