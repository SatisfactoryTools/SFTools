import {Injectable, Signal, computed, signal} from '@angular/core';
import {httpResource} from '@angular/common/http';
import {env} from '@env/env';
import {Version} from '@src/Model/API/Schema/Version';
import {VersionFile} from '@src/Model/API/Schema/VersionFile';
import {VersionFileCaching} from '@src/Model/API/VersionFileCaching';
import {Data} from '@src/Model/Data/Data';
import {DataTransformer} from '@src/Model/Data/DataTransformer';
import {VersionManager} from '@src/Model/Data/VersionManager';
import {PlannerLocationService} from '@src/Model/Planner/PlannerLocationService';

/**
 * Pages outside a version search the game data of the version "Continue planning" would open. That data is only
 * ever used by search: it never becomes the active version.
 */
@Injectable({providedIn: 'root'})
export class SearchVersionSource
{

	private readonly requestedSignal = signal(false);

	/** Null on version pages, which search their own version. */
	public readonly fallbackVersion: Signal<Version | null> = computed(() => {
		if (this.versionManager.activeVersion() !== null) {
			return null;
		}
		const location = this.plannerLocation.location();
		const visited = location === null ? null : this.versionManager.findByUrlSlug(location.versionSlug);
		return visited ?? this.versionManager.defaultPublicVersion(false);
	});

	public readonly version: Signal<Version | null> = computed(
		() => this.versionManager.activeVersion() ?? this.fallbackVersion(),
	);

	private readonly fallbackResource = httpResource<VersionFile>(() => {
		const version = this.fallbackVersion();
		if (!this.requestedSignal() || version === null) {
			return undefined;
		}
		return {url: `${env.apiUrl}/${version.dataPath}`, cache: VersionFileCaching.mode(version.dataPath)};
	});

	private readonly fallbackData: Signal<Data | null> = computed(() => {
		const file = this.fallbackResource.hasValue() ? this.fallbackResource.value() : null;
		const version = this.fallbackVersion();
		return file && version ? this.transformer.transform(file, this.versionManager.worldDataOf(version)?.limits ?? null) : null;
	});

	public readonly data: Signal<Data | null> = computed(() => this.versionManager.activeVersion() !== null
		? this.versionManager.activeVersionData()
		: this.fallbackData());

	public readonly loading: Signal<boolean> = computed(
		() => this.fallbackVersion() !== null && this.requestedSignal() && this.fallbackResource.isLoading(),
	);

	/** True when game results come from a version the page is not in, so the list says which one. */
	public readonly borrowed: Signal<boolean> = computed(() => this.fallbackVersion() !== null);

	public constructor(
		private readonly versionManager: VersionManager,
		private readonly plannerLocation: PlannerLocationService,
		private readonly transformer: DataTransformer,
	)
	{
	}

	/** Called when a search box gets focus, so the download starts before the first letter. */
	public request(): void
	{
		this.requestedSignal.set(true);
	}

}
