import {Injectable} from '@angular/core';
import {ItemForm} from '@src/Model/API/Schema/Data/Parts/ItemForm';
import {MapOverlays} from '@src/Components/Map/MapOverlays';
import {MapPlanSettingsService} from '@src/Components/Map/MapPlanSettingsService';
import {VersionManager} from '@src/Model/Data/VersionManager';
import {WorldLimitsCalculator} from '@src/Model/Data/WorldLimitsCalculator';
import {MapConveyorCaps} from '@src/Model/Map/MapConveyorCaps';
import {MapDistanceFormatter} from '@src/Model/Map/MapDistanceFormatter';
import {MapMarker} from '@src/Model/Map/MapMarker';
import {MapMarkerFact} from '@src/Model/Map/MapMarkerFact';
import {MinerTiers} from '@src/Model/Map/MinerTiers';

/** What a node gives with the plan's miner and belts, and how far it is from the plan's factory. Read when a popup opens. */
@Injectable()
export class MapMarkerFacts
{

	private readonly numbers = new Intl.NumberFormat('en-US', {maximumFractionDigits: 1});
	private readonly distances = new MapDistanceFormatter();

	public constructor(
		private readonly planSettings: MapPlanSettingsService,
		private readonly overlays: MapOverlays,
		private readonly versionManager: VersionManager,
		private readonly limits: WorldLimitsCalculator,
	)
	{
	}

	public of(marker: MapMarker): MapMarkerFact[]
	{
		const facts: MapMarkerFact[] = [];
		const rate = this.rate(marker);
		if (rate !== null) {
			facts.push(rate);
		}
		const spot = this.planSettings.settings()?.factorySpot;
		if (spot !== undefined && marker.kind !== 'player') {
			const name = this.overlays.targetName();
			facts.push({
				label: 'To the factory',
				value: this.distances.format(Math.hypot(marker.x - spot.x, marker.y - spot.y)),
				note: name === null ? null : `In a straight line to the factory location of "${name}"`,
			});
		}
		return facts;
	}

	private rate(marker: MapMarker): MapMarkerFact | null
	{
		if ((marker.kind !== 'node' && marker.kind !== 'well') || marker.resource === null || marker.purity === null) {
			return null;
		}
		const item = this.versionManager.activeVersionData()?.searchItemByClassName(marker.resource) ?? null;
		const solid = (item?.form ?? ItemForm.Solid) === ItemForm.Solid;
		const well = marker.kind === 'well';
		const conveyors = this.planSettings.conveyors();
		const caps = MapConveyorCaps.of(conveyors);
		const rate = this.limits.nodeRate(marker.purity, solid, well, caps.belt, caps.pipe, caps.minerMultiplier);
		const uncapped = this.limits.nodeRate(marker.purity, solid, well, Infinity, Infinity, caps.minerMultiplier);
		const extractor = well ? 'Resource Well Extractor' : solid ? `Miner Mk.${conveyors.minerMark ?? MinerTiers.MULTIPLIERS.length}` : 'Oil Extractor';
		const limit = rate < uncapped ? (solid && !well ? `, limited by a Mk.${conveyors.beltMark} belt` : `, limited by a Mk.${conveyors.pipeMark} pipe`) : '';
		return {label: 'Gives', value: `${this.numbers.format(rate)}/min`, note: `${extractor} at 250 %${limit}`};
	}

}
