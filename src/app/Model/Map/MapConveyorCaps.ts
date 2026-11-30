import {ConveyorTiers} from '@src/Model/Map/ConveyorTiers';
import {MinerTiers} from '@src/Model/Map/MinerTiers';
import {MapConveyors} from '@src/Model/Planner/MapConveyors';

/** What one node can deliver with the plan's conveyors and miners. */
export class MapConveyorCaps
{

	public constructor(
		public readonly belt: number,
		public readonly pipe: number,
		public readonly minerMultiplier: number,
	)
	{
	}

	public static of(conveyors: MapConveyors): MapConveyorCaps
	{
		return new MapConveyorCaps(ConveyorTiers.belt(conveyors.beltMark), ConveyorTiers.pipe(conveyors.pipeMark), MinerTiers.multiplier(conveyors.minerMark));
	}

}
