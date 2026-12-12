import {Injectable} from '@angular/core';
import {ActivatedRoute, Router} from '@angular/router';
import {MapLocation} from '@src/Components/Map/MapLocation';
import {MapLocationParams} from '@src/Components/Map/MapLocationParams';
import {VersionManager} from '@src/Model/Data/VersionManager';
import {MapLayerState} from '@src/Model/Map/MapLayerState';
import {MapTopicCatalog} from '@src/Model/Map/MapTopicCatalog';
import {AppStorage} from '@src/Model/Storage/AppStorage';

@Injectable()
export class PageMapLocation extends MapLocation
{

	public static readonly PARAMS: MapLocationParams = {view: 'view', layers: 'layers'};

	public constructor(router: Router, route: ActivatedRoute, storage: AppStorage, versionManager: VersionManager)
	{
		const topic = MapTopicCatalog.find(route.snapshot.paramMap.get('topic') ?? '');
		const versionId = versionManager.activeVersion()?.id ?? null;
		// A topic page shows its own layers: a remembered choice would hide what the link promised.
		super(
			router, route, PageMapLocation.PARAMS,
			topic !== null ? MapTopicCatalog.layers(topic) : MapLayerState.default(),
			topic === null && versionId !== null ? {storage, versionId} : null,
		);
	}

}
