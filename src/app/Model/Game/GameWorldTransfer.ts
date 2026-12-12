import {Injectable} from '@angular/core';
import {Router} from '@angular/router';
import {Version} from '@src/Model/API/Schema/Version';
import {VersionManager} from '@src/Model/Data/VersionManager';
import {WorldSettings} from '@src/Model/Data/WorldSettings';
import {WorldVersionFinder} from '@src/Model/Data/WorldVersionFinder';
import {GameSaveImport} from '@src/Model/Game/GameSaveImport';
import {PendingGameImport} from '@src/Model/Game/PendingGameImport';

/** Takes a game whose world this version lacks to a version that has it: an existing one, or the create page filled in. */
@Injectable({providedIn: 'root'})
export class GameWorldTransfer
{

	public constructor(
		private readonly versionManager: VersionManager,
		private readonly finder: WorldVersionFinder,
		private readonly pending: PendingGameImport,
		private readonly router: Router,
	)
	{
	}

	public matchingVersion(world: WorldSettings): Version | null
	{
		return this.finder.find(world);
	}

	/** False when the world's settings are unknown, so no version can be made for it. */
	public canCreate(world: WorldSettings): boolean
	{
		return this.finder.createParams(world) !== null;
	}

	/** The version's map loads the save once it opens. */
	public openIn(version: Version, save: GameSaveImport): void
	{
		if (this.carry(save)) {
			void this.router.navigate(['/', this.versionManager.urlSlug(version), 'map']);
		}
	}

	/** Once the version is created, its map loads the save. */
	public create(save: GameSaveImport): void
	{
		const params = save.world === null ? null : this.finder.createParams(save.world);
		if (params !== null && this.carry(save)) {
			void this.router.navigate(['/create-version'], {queryParams: params});
		}
	}

	private carry(save: GameSaveImport): boolean
	{
		const version = this.versionManager.activeVersion();
		if (version === null) {
			return false;
		}
		this.pending.carry(save, version.id);
		return true;
	}

}
