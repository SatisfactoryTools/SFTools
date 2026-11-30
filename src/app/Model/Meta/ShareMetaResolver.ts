import {Injectable} from '@angular/core';
import {SharedFolderNode} from '@src/Model/API/Schema/Shares/SharedFolderNode';
import {SharePayload} from '@src/Model/API/Schema/Shares/SharePayload';
import {IconUrlService} from '@src/Model/Data/IconUrlService';
import {VersionManager} from '@src/Model/Data/VersionManager';
import {PageMeta} from '@src/Model/Meta/PageMeta';
import {ShareTreeCache} from '@src/Model/Shares/ShareTreeCache';
import {Plural} from '@src/Model/Plural';

/** Mirrors the API MetaResolver::share(): keep them in sync. */
@Injectable({providedIn: 'root'})
export class ShareMetaResolver
{

	public constructor(
		private readonly versionManager: VersionManager,
		private readonly shareTrees: ShareTreeCache,
		private readonly iconUrls: IconUrlService,
	)
	{
	}

	public resolve(payload: SharePayload): PageMeta
	{
		const version = this.versionManager.findById(payload.version.id)?.name ?? payload.version.name;
		if (payload.type === 'folder') {
			const count = this.countPlans(payload.root as SharedFolderNode);
			return {
				title: payload.root.name,
				description: `Shared folder with ${Plural.count(count, 'plan')} for Satisfactory (${version}).`,
			};
		}

		return {
			title: payload.root.name,
			description: `Shared production plan for Satisfactory (${version}).`,
			image: this.planImage(payload),
		};
	}

	private countPlans(folder: SharedFolderNode): number
	{
		return folder.plans.length + folder.children.reduce((sum, child) => sum + this.countPlans(child), 0);
	}

	/** Only once the share's own version is the active one - its data holds the icon. */
	private planImage(payload: SharePayload): string | null
	{
		const data = this.versionManager.activeVersion()?.id === payload.version.id ? this.versionManager.activeVersionData() : null;
		const className = this.shareTrees.buildTree(payload).iconClassName;
		return data !== null && className !== null ? this.iconUrls.url(data.iconForClassName(className), 256) : null;
	}

}
