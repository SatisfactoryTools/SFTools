import {Observable, of} from 'rxjs';
import {ConflictResolution} from '@src/Model/Sync/ConflictResolution';
import {ConflictResolver} from '@src/Model/Sync/ConflictResolver';
import {Settings} from '@src/Model/Settings/Settings';
import {SettingsConflictService} from '@src/Model/Settings/SettingsConflictService';
import {SettingsDefaults} from '@src/Model/Settings/SettingsDefaults';
import {SettingsCategories} from '@src/Model/Settings/SettingsCategories';

/** Only the visible preferences are compared: the panel layout is device-specific and never triggers a prompt. */
export class InteractiveSettingsConflictResolver implements ConflictResolver<Settings>
{

	public constructor(private readonly service: SettingsConflictService)
	{
	}

	public resolve({local, remote}: ConflictResolution<Settings>): Observable<Settings>
	{
		const normalizedLocal = SettingsDefaults.normalize(local);
		const normalizedRemote = SettingsDefaults.normalize(remote);
		if (this.samePreferences(normalizedLocal, normalizedRemote)) {
			return of(normalizedLocal);
		}
		return this.service.present({local: normalizedLocal, remote: normalizedRemote});
	}

	private samePreferences(a: Settings, b: Settings): boolean
	{
		return SettingsCategories.ALL.every(category => JSON.stringify(a[category]) === JSON.stringify(b[category]));
	}

}
