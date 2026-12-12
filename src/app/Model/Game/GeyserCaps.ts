import {Injectable} from '@angular/core';
import {ExtraPowerResolver} from '@src/Model/Planner/ExtraPowerResolver';
import {VersionManager} from '@src/Model/Data/VersionManager';
import {GameManager} from '@src/Model/Game/GameManager';
import {GeyserCap} from '@src/Model/Game/GeyserCap';
import {ResourceAreaCalculator} from '@src/Model/Map/ResourceAreaCalculator';
import {WorldNodesManager} from '@src/Model/Map/WorldNodesManager';
import {PlanSettings} from '@src/Model/Planner/PlanSettings';

/** How many geothermal generators a plan can have: the geysers in its area (only the free ones when the area was counted that way), else in the whole world. */
@Injectable({providedIn: 'root'})
export class GeyserCaps
{

	private static readonly NONE: ReadonlySet<string> = new Set();

	public constructor(
		private readonly worldNodes: WorldNodesManager,
		private readonly games: GameManager,
		private readonly calculator: ResourceAreaCalculator,
		private readonly extraPower: ExtraPowerResolver,
		private readonly versionManager: VersionManager,
	)
	{
	}

	public cap(settings: PlanSettings | null | undefined): GeyserCap | null
	{
		const world = this.worldNodes.nodes();
		if (world === null) {
			const counts = this.extraPower.availableGeysers(this.versionManager.worldDataOf(this.versionManager.activeVersion()));
			return counts === null ? null : {counts, source: 'version', taken: 0};
		}
		const area = settings?.resourceArea ?? null;
		if (area === null) {
			return {counts: this.calculator.freeGeysers(world, GeyserCaps.NONE), source: 'world', taken: 0};
		}
		const taken = area.freeOnly === true ? this.games.taken() : GeyserCaps.NONE;
		const counts = this.calculator.freeGeysers(world, taken, area.points);
		const all = this.calculator.freeGeysers(world, GeyserCaps.NONE, area.points);
		return {counts, source: 'area', taken: all.impure + all.normal + all.pure - counts.impure - counts.normal - counts.pure};
	}

}
