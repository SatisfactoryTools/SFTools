import {ColorParser} from '@src/Model/ColorParser';

/** Shared by the graph and the Settings previews, so both show the same fill. */
export class NodeFillResolver
{

	private static readonly MIN_TEXT_CONTRAST = 4.5;

	// The dark node text (NodeGeometry.NODE_DARK_NAME_TEXT) and the palest light line (NODE_STATS_TEXT).
	private static readonly DARK_TEXT = '#0b1520';
	private static readonly PALEST_LIGHT_TEXT = '#d6dfea';

	public static fill(accent: string, strength: number): string
	{
		const rgb = ColorParser.rgb(accent) ?? {r: 0, g: 0, b: 0};
		const channel = (value: number): string => Math.round(Math.max(0, Math.min(255, value * strength))).toString(16).padStart(2, '0');
		return `#${channel(rgb.r)}${channel(rgb.g)}${channel(rgb.b)}`;
	}

	/** Dark text only where white falls short of 4.5:1 and dark reads better; the default solid colours keep white. */
	public static needsDarkText(fill: string): boolean
	{
		const white = NodeFillResolver.contrast('#ffffff', fill);
		return white < NodeFillResolver.MIN_TEXT_CONTRAST && NodeFillResolver.contrast(NodeFillResolver.DARK_TEXT, fill) > white;
	}

	/** On mid-bright fills the greyish detail lines drop under 4.5:1, so every line is drawn pure white. */
	public static needsWhiteText(fill: string): boolean
	{
		return !NodeFillResolver.needsDarkText(fill)
			&& NodeFillResolver.contrast(NodeFillResolver.PALEST_LIGHT_TEXT, fill) < NodeFillResolver.MIN_TEXT_CONTRAST;
	}

	private static contrast(first: string, second: string): number
	{
		const a = NodeFillResolver.luminance(first);
		const b = NodeFillResolver.luminance(second);
		return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
	}

	private static luminance(color: string): number
	{
		const rgb = ColorParser.rgb(color) ?? {r: 0, g: 0, b: 0};
		const channel = (value: number): number => {
			const normalized = value / 255;
			return normalized <= 0.03928 ? normalized / 12.92 : Math.pow((normalized + 0.055) / 1.055, 2.4);
		};
		return 0.2126 * channel(rgb.r) + 0.7152 * channel(rgb.g) + 0.0722 * channel(rgb.b);
	}

}
