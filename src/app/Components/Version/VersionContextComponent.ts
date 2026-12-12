import {Component, OnDestroy, ChangeDetectionStrategy} from '@angular/core';
import {RouterOutlet} from '@angular/router';
import {PageLoaderComponent} from '@src/Components/Common/PageLoaderComponent';
import {ServerUnreachableComponent} from '@src/Components/Common/ServerUnreachableComponent';
import {VersionManager} from '@src/Model/Data/VersionManager';
import {ConnectivityService} from '@src/Model/Network/ConnectivityService';
import {AppPlatform} from '@src/Model/Desktop/AppPlatform';
import {MissingVersionState} from '@src/Model/Data/MissingVersionState';
import {NotFoundComponent} from '@src/Components/Errors/NotFoundComponent';

@Component({
	templateUrl: './VersionContextComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [
		RouterOutlet,
		ServerUnreachableComponent,
		NotFoundComponent,
		PageLoaderComponent,
	],
})
export class VersionContextComponent implements OnDestroy
{

	protected readonly data;

	public constructor(
		protected readonly versionManager: VersionManager,
		protected readonly connectivity: ConnectivityService,
		protected readonly platform: AppPlatform,
		protected readonly missingVersion: MissingVersionState,
	)
	{
		this.data = this.versionManager.versionDataResource;
	}

	public ngOnDestroy(): void
	{
		this.versionManager.clearActiveVersion();
		this.missingVersion.set(null);
	}

}
