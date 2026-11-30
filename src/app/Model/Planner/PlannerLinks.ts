import {Injectable} from '@angular/core';
import {Router} from '@angular/router';
import {Version} from '@src/Model/API/Schema/Version';
import {VersionManager} from '@src/Model/Data/VersionManager';

@Injectable({providedIn: 'root'})
export class PlannerLinks
{

	public constructor(
		private readonly versionManager: VersionManager,
		private readonly router: Router,
	)
	{
	}

	/** Router commands for the planner of `version`, opened on `planId` when given. */
	public commands(version: Version, planId: string | null = null): string[]
	{
		const link = ['/', this.versionManager.urlSlug(version), 'planner'];
		return planId === null ? link : [...link, planId];
	}

	public open(version: Version, planId: string | null = null): Promise<boolean>
	{
		return this.router.navigate(this.commands(version, planId));
	}

}
