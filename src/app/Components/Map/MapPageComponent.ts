import {ChangeDetectionStrategy, Component, OnDestroy, effect} from '@angular/core';
import {ActivatedRoute, Router} from '@angular/router';
import {MapLocation} from '@src/Components/Map/MapLocation';
import {MapPanelRequests} from '@src/Components/Map/MapPanelRequests';
import {MapTargetComponent} from '@src/Components/Map/MapTargetComponent';
import {MapTargetSource} from '@src/Components/Map/MapTargetSource';
import {PageMapLocation} from '@src/Components/Map/PageMapLocation';
import {PageMapTargetSource} from '@src/Components/Map/PageMapTargetSource';
import {WorldMapComponent} from '@src/Components/Map/WorldMapComponent';
import {VersionManager} from '@src/Model/Data/VersionManager';
import {MapTopicCatalog} from '@src/Model/Map/MapTopicCatalog';
import {PageMetaService} from '@src/Model/Meta/PageMetaService';

@Component({
	template: '<h1 class="visually-hidden">Map</h1><world-map class="h-100"><map-target mapTarget/></world-map>',
	changeDetection: ChangeDetectionStrategy.Eager,
	providers: [
		{provide: MapLocation, useClass: PageMapLocation},
		PageMapTargetSource,
		{provide: MapTargetSource, useExisting: PageMapTargetSource},
		MapPanelRequests,
	],
	imports: [MapTargetComponent, WorldMapComponent],
	host: {style: 'position: fixed; top: var(--navbar-height, 56px); left: 0; right: 0; bottom: 0; overflow: hidden;'},
})
export class MapPageComponent implements OnDestroy
{

	public static readonly OPEN_PARAM = 'open';
	public static readonly OPEN_VIABILITY = 'viability';
	public static readonly OPEN_SAVE = 'save';

	public constructor(
		route: ActivatedRoute,
		router: Router,
		versionManager: VersionManager,
		requests: MapPanelRequests,
		private readonly pageMeta: PageMetaService,
	)
	{
		// Taken once: a reload or a copied link should not open the panel again.
		const open = route.snapshot.queryParamMap.get(MapPageComponent.OPEN_PARAM);
		if (open === MapPageComponent.OPEN_VIABILITY || open === MapPageComponent.OPEN_SAVE) {
			requests.request(open === MapPageComponent.OPEN_SAVE ? 'save' : 'sites');
			void router.navigate([], {relativeTo: route, queryParams: {[MapPageComponent.OPEN_PARAM]: null}, queryParamsHandling: 'merge', replaceUrl: true});
		}

		// Each topic has its own route match, so the topic never changes while the page lives.
		const topic = MapTopicCatalog.find(route.snapshot.paramMap.get('topic') ?? '');
		if (topic !== null) {
			effect(() => {
				const version = versionManager.activeVersion()?.name ?? '';
				pageMeta.set({
					title: `${topic.heading} (${version})`,
					description: topic.description.replaceAll('{V}', version),
				});
			});
		}
	}

	public ngOnDestroy(): void
	{
		this.pageMeta.clear();
	}

}
