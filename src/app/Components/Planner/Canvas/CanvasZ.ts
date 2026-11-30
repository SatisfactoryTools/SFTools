/** Explicit, because X6 auto-assigns insertion order and edges are added after nodes - they would cover the nodes they cross. */
export class CanvasZ
{

	public static readonly EDGE_BASE = 0;
	public static readonly NODE_BASE = 1;
	public static readonly NODE_HIGHLIGHT = 100000;
	public static readonly EDGE_HIGHLIGHT = 100001;
	public static readonly CONNECT_PREVIEW = 100002;
	/** Above highlighted edges: on touch, an edge's hit area would cover the port it ends at. */
	public static readonly SELECTED_TOUCH = 100003;

}
