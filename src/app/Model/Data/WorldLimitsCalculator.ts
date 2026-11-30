import {Injectable} from '@angular/core';
import {PurityCounts} from '@src/Model/API/Schema/World/PurityCounts';

@Injectable({providedIn: 'root'})
export class WorldLimitsCalculator
{

	// Per-node extraction at 250% clock by purity (impure x0.5, pure x2 of normal):

	// Miner Mk.3 240/min, Oil Extractor 120/min, Resource Well Extractor 60/min base.
	private static readonly SOLID_NODE_RATES: PurityCounts = {impure: 300, normal: 600, pure: 1200};
	private static readonly FLUID_NODE_RATES: PurityCounts = {impure: 150, normal: 300, pure: 600};
	private static readonly WELL_SATELLITE_RATES: PurityCounts = {impure: 75, normal: 150, pure: 300};

	// One extractor feeds one belt/pipe, so each node caps at the best conveyor.
	private static readonly BELT_CAP = 1200;
	private static readonly PIPE_CAP = 600;

	/** `minerMultiplier` scales solid nodes only (relative to a Miner Mk.3); fluids and wells have no miner tiers. */
	public rowLimit(nodes: PurityCounts | null, satellites: PurityCounts | null, solid: boolean, beltCap: number = WorldLimitsCalculator.BELT_CAP, pipeCap: number = WorldLimitsCalculator.PIPE_CAP, minerMultiplier: number = 1): number
	{
		let total = 0;
		if (nodes !== null) {
			total += this.total(nodes, solid ? this.solidRates(minerMultiplier) : WorldLimitsCalculator.FLUID_NODE_RATES, solid ? beltCap : pipeCap);
		}
		if (satellites !== null) {
			total += this.total(satellites, WorldLimitsCalculator.WELL_SATELLITE_RATES, pipeCap);
		}
		return total;
	}

	public nodeRate(purity: keyof PurityCounts, solid: boolean, satellite: boolean, beltCap: number = WorldLimitsCalculator.BELT_CAP, pipeCap: number = WorldLimitsCalculator.PIPE_CAP, minerMultiplier: number = 1): number
	{
		if (satellite) {
			return Math.min(WorldLimitsCalculator.WELL_SATELLITE_RATES[purity], pipeCap);
		}
		return solid ? Math.min(this.solidRates(minerMultiplier)[purity], beltCap) : Math.min(WorldLimitsCalculator.FLUID_NODE_RATES[purity], pipeCap);
	}

	private solidRates(minerMultiplier: number): PurityCounts
	{
		return {
			impure: WorldLimitsCalculator.SOLID_NODE_RATES.impure * minerMultiplier,
			normal: WorldLimitsCalculator.SOLID_NODE_RATES.normal * minerMultiplier,
			pure: WorldLimitsCalculator.SOLID_NODE_RATES.pure * minerMultiplier,
		};
	}

	private total(counts: PurityCounts, rates: PurityCounts, cap: number): number
	{
		return counts.impure * Math.min(rates.impure, cap)
			+ counts.normal * Math.min(rates.normal, cap)
			+ counts.pure * Math.min(rates.pure, cap);
	}

}
