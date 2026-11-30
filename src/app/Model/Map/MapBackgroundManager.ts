import {computed, Injectable} from '@angular/core';
import {httpResource} from '@angular/common/http';
import {env} from '@env/env';
import {MapPhotoSchema} from '@src/Model/API/Schema/Map/MapPhotoSchema';
import {MapSchema} from '@src/Model/API/Schema/Map/MapSchema';
import {VersionManager} from '@src/Model/Data/VersionManager';
import {MapBackground} from '@src/Model/Map/MapBackground';
import {MapBackgroundState} from '@src/Model/Map/MapBackgroundState';
import {MapPhoto} from '@src/Model/Map/MapPhoto';
import {MapPhotoSupport} from '@src/Model/Map/MapPhotoSupport';

@Injectable({providedIn: 'root'})
export class MapBackgroundManager
{

	private readonly mapId = computed<string | null>(() => this.versionManager.activeVersionData()?.mapId ?? null);

	private readonly photoId = computed<string | null>(() => this.versionManager.activeVersionData()?.mapPhotoId ?? null);

	// Keyed by the map id alone, so switching between versions that share a map keeps the loaded one.
	private readonly resource = httpResource<MapSchema>(() => {
		const id = this.mapId();
		return id === null ? undefined : `${this.baseUrl(id)}/map.json`;
	});

	private readonly photoResource = httpResource<MapPhotoSchema>(() => {
		const id = this.photoId();
		return id === null || this.photoSupport.supported() !== true ? undefined : `${this.baseUrl(id)}/photo.json`;
	});

	public readonly state = computed<MapBackgroundState>(() => {
		if (this.versionManager.activeVersionData() === null) {
			return 'loading';
		}
		if (this.mapId() === null) {
			return 'missing';
		}
		if (this.resource.error() !== undefined) {
			return 'error';
		}
		if (this.photoPending()) {
			return 'loading';
		}
		return this.resource.hasValue() && this.resource.value().id === this.mapId() ? 'ready' : 'loading';
	});

	public readonly background = computed<MapBackground | null>(() => {
		const id = this.mapId();
		if (id === null || this.state() !== 'ready') {
			return null;
		}
		return new MapBackground(this.resource.value()!, this.baseUrl(id));
	});

	/** Null while it loads, and for good when the version has none or the browser cannot show it: the drawn map stands in. */
	public readonly photo = computed<MapPhoto | null>(() => {
		const id = this.photoId();
		if (id === null || !this.photoResource.hasValue() || this.photoResource.value().id !== id) {
			return null;
		}
		return new MapPhoto(this.photoResource.value(), this.baseUrl(id));
	});

	public constructor(
		private readonly versionManager: VersionManager,
		private readonly photoSupport: MapPhotoSupport,
	)
	{
	}

	public retry(): void
	{
		this.resource.reload();
		this.photoResource.reload();
	}

	/** Waits for the photo, so the map does not open drawn and then swap; a photo that fails to load is just left out. */
	private photoPending(): boolean
	{
		if (this.photoId() === null || this.photoSupport.supported() === false) {
			return false;
		}
		return this.photoSupport.supported() === null || this.photoResource.isLoading();
	}

	private baseUrl(id: string): string
	{
		return `${env.apiUrl}/data/maps/${id}`;
	}

}
