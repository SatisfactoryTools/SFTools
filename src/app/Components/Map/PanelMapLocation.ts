import {Injectable} from '@angular/core';
import {ActivatedRoute, Router} from '@angular/router';
import {MapLocation} from '@src/Components/Map/MapLocation';
import {MapLocationParams} from '@src/Components/Map/MapLocationParams';
import {VersionManager} from '@src/Model/Data/VersionManager';
import {MapLayerState} from '@src/Model/Map/MapLayerState';
import {AppStorage} from '@src/Model/Storage/AppStorage';

@Injectable()
export class PanelMapLocation extends MapLocation
{

	// Prefixed: the planner URL carries other panels' state too.
	public static readonly PARAMS: MapLocationParams = {view: 'map', layers: 'mapLayers'};

	public constructor(router: Router, route: ActivatedRoute, storage: AppStorage, versionManager: VersionManager)
	{
		const versionId = versionManager.activeVersion()?.id ?? null;
		super(router, route, PanelMapLocation.PARAMS, MapLayerState.default(), versionId !== null ? {storage, versionId} : null);
	}

}
