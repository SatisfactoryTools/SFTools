import {SettingsCategory} from '@src/Model/Settings/SettingsCategory';

export interface SettingsFieldRef
{
	readonly category: SettingsCategory;
	readonly field: string;
}
