/** Building parts and decorations (foundations, walls, ramps, roofs, beams...): rarely what a search for an item means. */
export class CosmeticBuildings
{

	private static readonly PATTERN = /^(Desc_)?(Foundation|Ramp|InvertedRamp|RampDouble|RampInverted|Roof|SteelWall|Wall|Pillar|Beam|Catwalk|Walkway|Barrier|Concrete_Barrier|Fence|Railing|Ladder|Stair|Window|Door|Gate|BigGarageDoor|Flat_Frame|QuarterPipe|Sign|LargeFan|LargeVent|Glass|Tarp|Frame|Tilted|Down|Up|Inner|Outer|Half|StackableShelf)/i;

	public static has(className: string): boolean
	{
		return CosmeticBuildings.PATTERN.test(className);
	}

}
