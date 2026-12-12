import {Injectable} from '@angular/core';
import {Data} from '@src/Model/Data/Data';
import {VersionManager} from '@src/Model/Data/VersionManager';
import {CodexSlugIndex} from '@src/Components/Codex/CodexSlugIndex';

/** Turns codex paths between class names and readable slugs. Any path works in; links always go out with slugs. */
@Injectable({providedIn: 'root'})
export class CodexSlugs
{

	private readonly indexes = new WeakMap<Data, CodexSlugIndex>();

	public constructor(private readonly versionManager: VersionManager)
	{
	}

	public forData(data: Data): CodexSlugIndex
	{
		let index = this.indexes.get(data);
		if (index === undefined) {
			index = new CodexSlugIndex(data);
			this.indexes.set(data, index);
		}
		return index;
	}

	/** `items/Desc_WAT1_C` → `items/somersloop`, in the active version. */
	public toPublic(path: string, data: Data | null = this.versionManager.activeVersionData()): string
	{
		const segments = path.split('/');
		if (data === null || segments.length !== 2 || segments[1] === '') {
			return path;
		}
		return `${segments[0]}/${this.forData(data).slugOf(segments[0], segments[1])}`;
	}

	/** `items/somersloop` → `items/Desc_WAT1_C`. */
	public toClassPath(path: string): string
	{
		const data = this.versionManager.activeVersionData();
		const segments = path.split('/');
		if (data === null || segments.length !== 2 || segments[1] === '') {
			return path;
		}
		return `${segments[0]}/${this.forData(data).classNameOf(segments[0], segments[1])}`;
	}

}
