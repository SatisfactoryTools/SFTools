import {Component, ChangeDetectionStrategy} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {NumberInputDirective} from '@src/Components/Common/NumberInputDirective';
import {NumberSettings} from '@src/Model/Settings/NumberSettings';
import {SettingsManager} from '@src/Model/Settings/SettingsManager';
import {RateFormatter} from '@src/Model/RateFormatter';
import {SettingResetButtonComponent} from '@src/Components/Settings/SettingResetButtonComponent';
import {SettingsSectionComponent} from '@src/Components/Settings/SettingsSectionComponent';
import {faHashtag} from '@fortawesome/free-solid-svg-icons';
import {SettingsFieldRef} from '@src/Components/Settings/SettingsFieldRef';
import {SettingsMoreComponent} from '@src/Components/Settings/SettingsMoreComponent';

@Component({
	selector: 'settings-numbers',
	templateUrl: './SettingsNumbersComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [NumberInputDirective, SettingResetButtonComponent, FormsModule, SettingsSectionComponent, SettingsMoreComponent],
})
export class SettingsNumbersComponent
{

	public readonly sectionIcon = faHashtag;

	public readonly precisionFields: readonly SettingsFieldRef[] = [
		{category: 'numbers', field: 'clockSpeedPrecision'},
		{category: 'numbers', field: 'machineCountPrecision'},
	];

	public constructor(
		private readonly settings: SettingsManager,
		public readonly rateFormatter: RateFormatter,
	)
	{
	}

	public get numbers(): NumberSettings
	{
		return this.settings.numbers();
	}

	public set<K extends keyof NumberSettings>(key: K, value: NumberSettings[K]): void
	{
		const patch: Partial<NumberSettings> = {};
		patch[key] = value;
		this.settings.updateNumbers(patch);
	}

	public setPrecision(key: 'itemAmountPrecision' | 'clockSpeedPrecision' | 'machineCountPrecision', value: number, max: number): void
	{
		this.set(key, this.clamp(value, 0, max));
	}

	private clamp(value: number, min: number, max: number): number
	{
		if (!Number.isFinite(value)) {
			return min;
		}
		return Math.min(max, Math.max(min, Math.round(value)));
	}

}
