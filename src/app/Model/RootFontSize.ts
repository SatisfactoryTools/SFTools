/** Sizes designed at the 16px browser default grow with the user's browser text size. */
export class RootFontSize
{

	private static readonly BASE = 16;

	public static scale(px: number): number
	{
		const size = parseFloat(getComputedStyle(document.documentElement).fontSize);
		return Math.round(px * (Number.isFinite(size) && size > 0 ? size : RootFontSize.BASE) / RootFontSize.BASE);
	}

}
