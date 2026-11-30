import {SettingOption} from '@src/Components/Settings/SettingOption';

export class SettingOptions
{

	public static describe<T>(options: readonly SettingOption<T>[], value: T): string
	{
		return options.find(option => option.value === value)?.description ?? '';
	}

}
