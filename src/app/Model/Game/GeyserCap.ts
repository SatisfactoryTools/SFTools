import {GeothermalGenerators} from '@src/Model/Planner/GeothermalGenerators';

export interface GeyserCap
{
	readonly counts: GeothermalGenerators;
	/** The plan's resource area, the whole map, or only the version's totals when its map is not loaded. */
	readonly source: 'area' | 'world' | 'version';
	/** Geysers left out because they have a generator in the player's game: only for an area counted with free nodes only. */
	readonly taken: number;
}
