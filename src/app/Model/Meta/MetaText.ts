/** Mirrors tools-api app/Model/Services/Meta/MetaText.php: keep them in sync. Code points are counted, not UTF-16 units, to match PHP mb_ functions. */
export class MetaText
{

	public static readonly SITE_NAME = 'Satisfactory Tools';
	public static readonly TITLE_SUFFIX = ' - ' + MetaText.SITE_NAME;
	public static readonly HOME_TITLE = MetaText.SITE_NAME + ' - Production calculator & planner';
	public static readonly DESCRIPTION_MAX_LENGTH = 200;

	public static readonly DEFAULT_DESCRIPTION = 'Free production calculator and planner for Satisfactory. Tell it what you want to make and it works out the machines, recipes and resources you need. Also a codex, map, custom versions and mods.';

	/** Tag-like markup only (`<b>`, `</color>`, `<img src=…/>`), so a bare "<" in text survives. */
	private static readonly TAG_PATTERN = /<\/?[A-Za-z][^<>]*>/gu;

	public static title(title: string): string
	{
		const collapsed = MetaText.collapse(title);
		return collapsed === '' ? MetaText.SITE_NAME : collapsed + MetaText.TITLE_SUFFIX;
	}

	public static description(text: string): string
	{
		// Repeated until nothing matches: removing "<b>" from "<a<b>>" leaves a new tag "<a >", and one pass would leave it for the next call.
		let stripped = text;
		for (let previous = ''; previous !== stripped;) {
			previous = stripped;
			stripped = stripped.replace(MetaText.TAG_PATTERN, ' ');
		}
		const collapsed = MetaText.collapse(stripped);
		const characters = Array.from(collapsed);
		if (characters.length <= MetaText.DESCRIPTION_MAX_LENGTH) {
			return collapsed;
		}

		let cut = characters.slice(0, MetaText.DESCRIPTION_MAX_LENGTH - 1).join('');
		const space = cut.lastIndexOf(' ');
		// A single overlong word is cut mid-word rather than dropped whole.
		if (space > 0) {
			cut = cut.slice(0, space);
		}
		return cut.replace(/[\s,.;:–-]+$/u, '') + '…';
	}

	private static collapse(text: string): string
	{
		return text.replace(/\s+/gu, ' ').trim();
	}

}
