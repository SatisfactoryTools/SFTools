import {Component, ChangeDetectionStrategy} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {faMap} from '@fortawesome/free-solid-svg-icons';
import {SettingResetButtonComponent} from '@src/Components/Settings/SettingResetButtonComponent';
import {SettingsSectionComponent} from '@src/Components/Settings/SettingsSectionComponent';
import {MapSettings} from '@src/Model/Settings/MapSettings';
import {SettingsManager} from '@src/Model/Settings/SettingsManager';

@Component({
	selector: 'settings-map',
	templateUrl: './SettingsMapComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [FormsModule, SettingResetButtonComponent, SettingsSectionComponent],
})
export class SettingsMapComponent
{

	public readonly sectionIcon = faMap;

	public constructor(private readonly settings: SettingsManager)
	{
	}

	public get map(): MapSettings
	{
		return this.settings.map();
	}

	public set<K extends keyof MapSettings>(key: K, value: MapSettings[K]): void
	{
		const patch: Partial<MapSettings> = {};
		patch[key] = value;
		this.settings.updateMap(patch);
	}

}
