import {OptimisationPresetId} from '@src/Model/Planner/OptimisationPresetId';
import {OptimisationSettings} from '@src/Model/Planner/OptimisationSettings';

export interface OptimisationPreset
{
	readonly id: OptimisationPresetId;
	readonly label: string;
	readonly description: string;
	/** Every goal switch and weight the preset decides; weights of goals it turns off are left alone. */
	readonly settings: OptimisationSettings;
}
