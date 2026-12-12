import {Injectable} from '@angular/core';
import {ConfirmDialogService} from '@src/Components/Common/ConfirmDialogService';
import {FolderGroupMode} from '@src/Model/Planner/FolderGroupMode';
import {PlanManager} from '@src/Model/Planner/PlanManager';
import {SettingsGroup} from '@src/Model/Planner/SettingsGroup';
import {SettingsGroups} from '@src/Model/Planner/SettingsGroups';
import {Plural} from '@src/Model/Plural';

/** Shared by the folder header and the tabs' own "for plans inside" buttons, so both ask the same question. */
@Injectable({providedIn: 'root'})
export class FolderSettingsActions
{

	public static readonly MODE_LABELS: Record<FolderGroupMode, string> = {
		default: 'Default for new plans',
		fixed: 'Same for all plans',
		pool: 'Shared pool',
	};

	public static readonly MODE_HINTS: Record<FolderGroupMode, string> = {
		default: 'Each plan can change its own copy',
		fixed: 'Every plan inside uses it and cannot change it',
		pool: 'All plans inside draw from one shared set of limits',
	};

	public constructor(
		private readonly planManager: PlanManager,
		private readonly confirmDialog: ConfirmDialogService,
	)
	{
	}

	public async setGroupMode(folderId: string, group: SettingsGroup, mode: FolderGroupMode): Promise<boolean>
	{
		const folder = this.planManager.folders().find(f => f.id === folderId);
		if (!folder || folder.settings === null || this.planManager.folderGroupMode(folder, group) === mode) {
			return false;
		}
		if (mode !== 'default' && this.planManager.fixGroupsBlocker(folderId) !== null) {
			return false;
		}
		if (this.planManager.folderGroupMode(folder, group) === 'default') {
			const count = this.planManager.innerPlans(folderId).length;
			const label = SettingsGroups.labelOf(group);
			const what = mode === 'pool' ? 'shared resource limits' : `${label} settings`;
			if (count > 0 && !await this.confirmDialog.ask({
				message: `Apply the folder's ${what} to the ${Plural.count(count, 'plan')} inside "${folder.name}"? Their own ${label} settings are replaced.`,
				confirmLabel: 'Apply',
			})) {
				return false;
			}
		}
		this.planManager.setFolderGroupMode(folderId, group, mode);
		return true;
	}

	/** Gives the folder its own settings first when it has none: they start as a copy of what it used so far. */
	public async sharePool(folderId: string): Promise<boolean>
	{
		const folder = this.planManager.folders().find(f => f.id === folderId);
		if (!folder || this.planManager.customSettingsBlocker(folderId) !== null || this.planManager.fixGroupsBlocker(folderId) !== null) {
			return false;
		}
		const enabled = folder.settings === null;
		if (enabled) {
			this.planManager.enableFolderSettings(folderId);
		}
		const done = await this.setGroupMode(folderId, 'resources', 'pool');
		if (!done && enabled) {
			this.planManager.setFolderSettings(folderId, null);
		}
		return done;
	}

	public summary(folderId: string): string
	{
		const folder = this.planManager.folders().find(f => f.id === folderId);
		if (!folder) {
			return '';
		}
		if (folder.settings === null) {
			const parent = this.planManager.folders().find(f => f.id === folder.parentId);
			return parent ? `uses the settings of "${parent.name}"` : 'uses your defaults';
		}
		if (folder.fixedGroups.length === 0) {
			return 'defaults for new plans';
		}
		const labels = folder.fixedGroups.map(group => group === 'resources' && folder.resourcePool ? 'Resources (shared pool)' : SettingsGroups.labelOf(group));
		return `same for all plans: ${labels.join(', ')}`;
	}

}
