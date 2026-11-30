import {WorldDataMode} from '@src/Model/API/Schema/World/WorldDataMode';
import {WorldDataPurity} from '@src/Model/API/Schema/World/WorldDataPurity';

export interface LoadedWorldSettings
{
	readonly seed: number;
	readonly mode: WorldDataMode;
	readonly purity: WorldDataPurity;
}
