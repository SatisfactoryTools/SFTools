import {Component, ChangeDetectionStrategy} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {RouterLink} from '@angular/router';
import {AccountProfileService} from '@src/Model/Auth/AccountProfileService';
import {AuthService} from '@src/Model/Auth/AuthService';
import {AccountSettings} from '@src/Model/Settings/AccountSettings';
import {SettingsManager} from '@src/Model/Settings/SettingsManager';
import {SettingResetButtonComponent} from '@src/Components/Settings/SettingResetButtonComponent';
import {SettingsSectionComponent} from '@src/Components/Settings/SettingsSectionComponent';
import {InfoNoteComponent} from '@src/Components/Common/InfoNoteComponent';
import {faUser} from '@fortawesome/free-solid-svg-icons';
import {AppPlatform} from '@src/Model/Desktop/AppPlatform';

@Component({
	selector: 'settings-account',
	templateUrl: './SettingsAccountComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [SettingResetButtonComponent, FormsModule, RouterLink, SettingsSectionComponent, InfoNoteComponent],
})
export class SettingsAccountComponent
{

	public readonly sectionIcon = faUser;

	public constructor(
		private readonly settings: SettingsManager,
		protected readonly auth: AuthService,
		protected readonly platform: AppPlatform,
		protected readonly account: AccountProfileService,
	)
	{
	}

	public get accountSettings(): AccountSettings
	{
		return this.settings.account();
	}

	public set<K extends keyof AccountSettings>(key: K, value: AccountSettings[K]): void
	{
		const patch: Partial<AccountSettings> = {};
		patch[key] = value;
		this.settings.updateAccount(patch);
	}

}
