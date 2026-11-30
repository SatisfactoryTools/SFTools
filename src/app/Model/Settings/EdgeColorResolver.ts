import {ColorParser} from '@src/Model/ColorParser';

export class EdgeColorResolver
{

	public static readonly DEFAULT_COLOR = '#5c718a';

	// Hand-picked for the default colour; other colours are lightened towards white instead.
	private static readonly DEFAULT_HOVER = '#91acc6';

	private static readonly HOVER_LIGHTEN = 0.4;

	public static hover(color: string): string
	{
		if (color.toLowerCase() === EdgeColorResolver.DEFAULT_COLOR) {
			return EdgeColorResolver.DEFAULT_HOVER;
		}
		const rgb = ColorParser.rgb(color) ?? {r: 0, g: 0, b: 0};
		const channel = (base: number): string => Math.round(base + (255 - base) * EdgeColorResolver.HOVER_LIGHTEN).toString(16).padStart(2, '0');
		return `#${channel(rgb.r)}${channel(rgb.g)}${channel(rgb.b)}`;
	}

}
