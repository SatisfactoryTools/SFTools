import {Component, ChangeDetectionStrategy} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {SettingResetButtonComponent} from '@src/Components/Settings/SettingResetButtonComponent';
import {SettingsSectionComponent} from '@src/Components/Settings/SettingsSectionComponent';
import {GraphLayoutDefaults} from '@src/Model/Planner/GraphLayoutDefaults';
import {PlanDefaultsSettings} from '@src/Model/Settings/PlanDefaultsSettings';
import {SettingsManager} from '@src/Model/Settings/SettingsManager';
import {faFileCirclePlus} from '@fortawesome/free-solid-svg-icons';
import {SettingsFieldRef} from '@src/Components/Settings/SettingsFieldRef';
import {SettingsMoreComponent} from '@src/Components/Settings/SettingsMoreComponent';

@Component({
	selector: 'settings-plan-defaults',
	templateUrl: './SettingsPlanDefaultsComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [FormsModule, SettingResetButtonComponent, SettingsSectionComponent, SettingsMoreComponent],
})
export class SettingsPlanDefaultsComponent
{

	public readonly sectionIcon = faFileCirclePlus;

	public readonly spacingFields: readonly SettingsFieldRef[] = [
		{category: 'planDefaults', field: 'graphNodeSpacing'},
		{category: 'planDefaults', field: 'graphLayerSpacing'},
	];

	public constructor(private readonly settings: SettingsManager)
	{
	}

	public get planDefaults(): PlanDefaultsSettings
	{
		return this.settings.planDefaults();
	}

	public set<K extends keyof PlanDefaultsSettings>(key: K, value: PlanDefaultsSettings[K]): void
	{
		const patch: Partial<PlanDefaultsSettings> = {};
		patch[key] = value;
		this.settings.updatePlanDefaults(patch);
	}

	/** Range inputs emit strings through ngModel - coerce before storing. */
	public setGraphNodeSpacing(value: number | string): void
	{
		this.settings.updatePlanDefaults({graphNodeSpacing: this.toSpacing(value, GraphLayoutDefaults.SETTINGS.nodeSpacing)});
	}

	public setGraphLayerSpacing(value: number | string): void
	{
		this.settings.updatePlanDefaults({graphLayerSpacing: this.toSpacing(value, GraphLayoutDefaults.SETTINGS.layerSpacing)});
	}

	private toSpacing(value: number | string, fallback: number): number
	{
		const parsed = Number(value);
		return Number.isFinite(parsed) ? Math.min(200, Math.max(0, parsed)) : fallback;
	}

}
