import {computed, Injectable, Signal} from '@angular/core';
import {MapPlanSettingsService} from '@src/Components/Map/MapPlanSettingsService';
import {MapMarkerBuilder} from '@src/Model/Map/MapMarkerBuilder';
import {ExtraPowerResolver} from '@src/Model/Planner/ExtraPowerResolver';

/** What the target plan or folder mines, for the map's "only what the plan uses" filter. */
@Injectable()
export class MapUsedResources
{

	private static readonly EPSILON = 1e-6;

	/** Resource keys as the node markers group them; null without a calculated plan to ask. */
	public readonly usedKeys: Signal<ReadonlySet<string> | null> = computed(() => {
		const plans = this.planSettings.plans();
		const usage = this.planSettings.usage();
		if (plans === null || usage === null || !this.planSettings.calculated()) {
			return null;
		}
		const keys = new Set([...usage].filter(([, amount]) => amount > MapUsedResources.EPSILON).map(([className]) => MapMarkerBuilder.resourceKey(className)));
		if (plans.some(plan => this.extraPower.resolve(plan.settings).geothermalCount > 0)) {
			keys.add(MapMarkerBuilder.GEYSER);
		}
		return keys;
	});

	public constructor(
		private readonly planSettings: MapPlanSettingsService,
		private readonly extraPower: ExtraPowerResolver,
	)
	{
	}

}
