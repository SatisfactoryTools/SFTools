import {Data} from '@src/Model/Data/Data';

/**
 * Readable codex addresses (`items/somersloop`) for one version's data. Mirrors tools-api VersionMetaIndex::slugs():
 * keep the rule in sync. Names whose slug two entries of a section share keep their class names.
 */
export class CodexSlugIndex
{

	private readonly slugsByClass = new Map<string, Map<string, string>>();
	private readonly classesBySlug = new Map<string, Map<string, string>>();

	public constructor(data: Data)
	{
		this.add('items', data.items);
		this.add('recipes', data.recipes);
		this.add('buildings', data.buildings);
		this.add('schematics', data.schematics);
	}

	public static slugify(name: string): string
	{
		return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
	}

	public slugOf(section: string, className: string): string
	{
		return this.slugsByClass.get(section)?.get(className) ?? className;
	}

	/** The class name behind a slug, or the segment itself (class names keep working). */
	public classNameOf(section: string, segment: string): string
	{
		return this.classesBySlug.get(section)?.get(segment) ?? segment;
	}

	private add(section: string, entries: ReadonlyArray<{className: string; name: string}>): void
	{
		const owners = new Map<string, string[]>();
		for (const entry of entries) {
			const slug = CodexSlugIndex.slugify(entry.name);
			if (slug !== '') {
				owners.set(slug, [...(owners.get(slug) ?? []), entry.className]);
			}
		}
		const byClass = new Map<string, string>();
		const bySlug = new Map<string, string>();
		for (const [slug, classNames] of owners) {
			if (classNames.length === 1) {
				byClass.set(classNames[0], slug);
				bySlug.set(slug, classNames[0]);
			}
		}
		this.slugsByClass.set(section, byClass);
		this.classesBySlug.set(section, bySlug);
	}

}
