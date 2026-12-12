export interface NodeStyle
{
	bodyFill: string;
	bodyStroke: string;
	darkText: boolean;
	/** Every text line pure white; see NodeFillResolver.needsWhiteText. */
	whiteText: boolean;
	name: string;
	machines: string;
	stats: string;
	locked: boolean;
	done: boolean;
	warning: boolean;
}
