import {CodexFilter} from '@src/Components/Codex/CodexFilter';
import {SchematicType} from '@src/Model/API/Schema/Data/Parts/SchematicType';
import {CosmeticBuildings} from '@src/Model/Data/CosmeticBuildings';
import {Data} from '@src/Model/Data/Data';
import {Building} from '@src/Model/Data/Entities/Building';
import {Recipe} from '@src/Model/Data/Entities/Recipe';
import {Schematic} from '@src/Model/Data/Entities/Schematic';

/** The filter chips of the codex lists, and which chip an entry falls under. */
export class CodexCategories
{

	public static readonly BUILDINGS: ReadonlyArray<CodexFilter> = [
		{id: 'production', label: 'Production', defaultOn: true},
		{id: 'power', label: 'Power', defaultOn: true},
		{id: 'logistics', label: 'Logistics', defaultOn: true},
		{id: 'other', label: 'Other', defaultOn: true},
		{id: 'parts', label: 'Building parts', defaultOn: false},
	];

	public static readonly SCHEMATICS: ReadonlyArray<CodexFilter> = [
		{id: 'milestones', label: 'Milestones', defaultOn: true},
		{id: 'mam', label: 'MAM', defaultOn: true},
		{id: 'alternates', label: 'Alternates', defaultOn: true},
		{id: 'shop', label: 'Shop', defaultOn: true},
		{id: 'other', label: 'Other', defaultOn: true},
		{id: 'cosmetic', label: 'Cosmetics', defaultOn: false},
	];

	public static readonly RECIPES: ReadonlyArray<CodexFilter> = [
		{id: 'standard', label: 'Standard', defaultOn: true},
		{id: 'alternate', label: 'Alternate', defaultOn: true},
	];

	private static readonly POWER = /Power(Line|Pole|Switch|Storage|Tower)|PriorityPowerSwitch|Generator|AlienPowerBuilding/i;

	private static readonly LOGISTICS = /Conveyor|Pipe|Pump|Valve|Splitter|Merger|Train|Rail|Station|Truck|Drone|Storage|Hyper|Elevator|Lift|Container|Docking|Tractor|Explorer|Cyberwagon|Wagon|Locomotive|Tank|Blueprint/i;

	// Decoration the shared cosmetic list (used by search) leaves out.
	private static readonly DECORATION = /Fence|WidgetSign|Light|Billboard/i;

	private static readonly COSMETIC_SCHEMATIC = /Customizer|Cosmetic/i;

	public static building(building: Building, productionMachines: ReadonlySet<string>): string
	{
		if (CosmeticBuildings.has(building.className) || CodexCategories.DECORATION.test(building.className)) {
			return 'parts';
		}
		if (productionMachines.has(building.className) || building.miningRatePerCycle > 0 || building.className === 'Desc_WaterPump_C') {
			return 'production';
		}
		if (building.powerProduction > 0 || building.fuel.length > 0 || CodexCategories.POWER.test(building.className)) {
			return 'power';
		}
		if (building.beltSpeed > 0 || building.isVehicle || CodexCategories.LOGISTICS.test(building.className)) {
			return 'logistics';
		}
		return 'other';
	}

	public static productionMachines(data: Data): Set<string>
	{
		return new Set(data.getProductionMachines().map(building => building.className));
	}

	public static schematic(schematic: Schematic): string
	{
		// The game's own "custom" schematics are customizer unlocks and music tapes.
		if (schematic.type === SchematicType.Customisation || schematic.type === SchematicType.Custom
			|| CodexCategories.COSMETIC_SCHEMATIC.test(schematic.className)) {
			return 'cosmetic';
		}
		switch (schematic.type) {
			case SchematicType.Milestone:
				return 'milestones';
			case SchematicType.MAM:
				return 'mam';
			case SchematicType.Alternate:
				return 'alternates';
			case SchematicType.AwesomeSink:
				return 'shop';
			default:
				return 'other';
		}
	}

	public static recipe(recipe: Recipe): string
	{
		return recipe.alternate ? 'alternate' : 'standard';
	}

}
