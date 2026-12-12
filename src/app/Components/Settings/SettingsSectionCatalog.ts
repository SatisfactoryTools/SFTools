import {faDesktop, faDiagramProject, faFileCirclePlus, faHashtag, faHeart, faKeyboard, faMap, faTableColumns, faUser} from '@fortawesome/free-solid-svg-icons';
import {SettingsSection} from '@src/Components/Settings/SettingsSection';
import {SettingsCategory} from '@src/Model/Settings/SettingsCategory';

export class SettingsSectionCatalog
{

	public static readonly SECTIONS: readonly SettingsSection[] = [
		{id: 'planner', label: 'Planner', icon: faTableColumns},
		{id: 'graph', label: 'Graph', icon: faDiagramProject},
		{id: 'plan-defaults', label: 'Plan defaults', icon: faFileCirclePlus},
		{id: 'numbers', label: 'Numbers', icon: faHashtag},
		{id: 'map', label: 'Map', icon: faMap},
		{id: 'hotkeys', label: 'Hotkeys', icon: faKeyboard},
		{id: 'account', label: 'Account', icon: faUser},
	];

	public static readonly DESKTOP: SettingsSection = {id: 'desktop', label: 'Desktop app', icon: faDesktop};

	public static readonly SUPPORTER: SettingsSection = {id: 'supporter', label: 'Supporter', icon: faHeart};

	public static readonly CATEGORY_SECTIONS: Readonly<Record<SettingsCategory, string>> = {
		numbers: 'numbers',
		graph: 'graph',
		planner: 'planner',
		map: 'map',
		planDefaults: 'plan-defaults',
		account: 'account',
		hotkeys: 'hotkeys',
	};

	public static labelOf(id: string): string
	{
		return [...SettingsSectionCatalog.SECTIONS, SettingsSectionCatalog.DESKTOP, SettingsSectionCatalog.SUPPORTER]
			.find(section => section.id === id)?.label ?? id;
	}

}
