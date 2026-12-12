import {Injectable} from '@angular/core';
import {ConfirmDialogService} from '@src/Components/Common/ConfirmDialogService';
import {PlanTreeEntry} from '@src/Components/Planner/Panels/Plans/PlanTreeEntry';
import {Folder} from '@src/Model/Planner/Folder';
import {PlanManager} from '@src/Model/Planner/PlanManager';
import {PlanNameResolver} from '@src/Model/Planner/PlanNameResolver';
import {PlanStoreTree} from '@src/Model/Planner/PlanStoreTree';
import {SettingsGroups} from '@src/Model/Planner/SettingsGroups';
import {Plural} from '@src/Model/Plural';

/** Moves plans and folders between folders, asking first when a folder that sets settings would overwrite theirs. Shared by drag and drop and "Move to…". */
@Injectable({providedIn: 'root'})
export class PlanTreeMover
{

	public constructor(
		private readonly planManager: PlanManager,
		private readonly planNames: PlanNameResolver,
		private readonly confirmDialog: ConfirmDialogService,
	)
	{
	}

	/** A folder can't go into itself or below itself. */
	public canMoveInto(entry: PlanTreeEntry, folderId: string | null): boolean
	{
		if (entry.type === 'plan' || folderId === null) {
			return true;
		}
		return folderId !== entry.id && !PlanStoreTree.collectDescendantIds(entry.id, this.planManager.folders()).includes(folderId);
	}

	/** Where the entry sits now: a subplan counts as being nowhere, so every folder is a real move for it. */
	public currentFolderOf(entry: PlanTreeEntry): string | null | undefined
	{
		if (entry.type === 'folder') {
			return this.planManager.folders().find(f => f.id === entry.id)?.parentId ?? null;
		}
		const plan = this.planManager.findPlan(entry.id);
		return plan === null || plan.parentPlanId !== null ? undefined : plan.folderId;
	}

	/** Returns how many entries moved. */
	public async moveTo(entries: readonly PlanTreeEntry[], folderId: string | null): Promise<number>
	{
		const movable = this.withoutNested(entries).filter(entry => this.canMoveInto(entry, folderId) && this.currentFolderOf(entry) !== folderId);
		if (movable.length === 0) {
			return 0;
		}
		const confirmed = movable.length === 1
			? movable[0].type === 'plan' ? await this.confirmPlanMove(movable[0].id, folderId, null) : await this.confirmFolderMove(movable[0].id, folderId)
			: await this.confirmManyMove(movable, folderId);
		if (!confirmed) {
			return 0;
		}
		movable.forEach(entry => entry.type === 'plan'
			? this.planManager.movePlan(entry.id, folderId)
			: this.planManager.moveFolder(entry.id, folderId));
		return movable.length;
	}

	/** Entries inside a selected folder or plan move with it. */
	public withoutNested(entries: readonly PlanTreeEntry[]): PlanTreeEntry[]
	{
		const folderIds = new Set(entries.filter(entry => entry.type === 'folder').map(entry => entry.id));
		const planIds = new Set(entries.filter(entry => entry.type === 'plan').map(entry => entry.id));
		const folders = this.planManager.folders();
		const plans = this.planManager.plans();
		const insideFolder = (folderId: string | null): boolean => {
			const seen = new Set<string>();
			for (let id = folderId; id !== null && !seen.has(id); id = folders.find(f => f.id === id)?.parentId ?? null) {
				if (folderIds.has(id)) {
					return true;
				}
				seen.add(id);
			}
			return false;
		};
		return entries.filter(entry => {
			if (entry.type === 'folder') {
				return !insideFolder(folders.find(f => f.id === entry.id)?.parentId ?? null);
			}
			const plan = plans.find(p => p.id === entry.id);
			if (!plan) {
				return false;
			}
			const seen = new Set<string>();
			for (let id = plan.parentPlanId; id !== null && !seen.has(id); id = plans.find(p => p.id === id)?.parentPlanId ?? null) {
				if (planIds.has(id)) {
					return false;
				}
				seen.add(id);
			}
			return !insideFolder(PlanStoreTree.topLevelFolderIdOf(plan, plans));
		});
	}

	public async confirmPlanMove(planId: string, folderId: string | null, parentPlanId: string | null): Promise<boolean>
	{
		const plans = this.planManager.plans();
		const plan = plans.find(p => p.id === planId);
		if (!plan) {
			return false;
		}
		const parent = parentPlanId === null ? null : plans.find(p => p.id === parentPlanId) ?? null;
		const targetFolderId = parent ? this.planManager.folderIdOfPlan(parent) : folderId;
		const fixed = this.planManager.fixedFolderForFolder(targetFolderId);
		if (!fixed || fixed.id === this.planManager.fixedFolderOf(plan)?.id) {
			return true;
		}
		const groups = fixed.fixedGroups.map(group => SettingsGroups.labelOf(group)).join(', ');
		return this.confirmDialog.ask({
			message: `Move "${this.planNames.displayName(plan)}" into "${fixed.name}"? Its ${groups} settings will be replaced by the folder's settings.`,
			confirmLabel: 'Move',
		});
	}

	public async confirmFolderMove(folderId: string, newParentId: string | null): Promise<boolean>
	{
		const folders = this.planManager.folders();
		const fixed = this.planManager.fixedFolderForFolder(newParentId);
		if (!fixed || fixed.id === folderId) {
			return true;
		}
		const moved = folders.find(f => f.id === folderId);
		const withSettings = folders.filter(f => f.settings !== null && (f.id === folderId || this.isInside(f, folderId, folders)));
		if (!moved || withSettings.length === 0) {
			return true;
		}
		const names = withSettings.map(f => `"${f.name}"`).join(', ');
		return this.confirmDialog.ask({
			message: `Move "${moved.name}" into "${fixed.name}"? ${names} ${Plural.word(withSettings.length, 'loses its', 'lose their')} custom settings. `
				+ `"${fixed.name}" fixes the settings for everything inside it.`,
			confirmLabel: 'Move',
		});
	}

	private async confirmManyMove(entries: readonly PlanTreeEntry[], folderId: string | null): Promise<boolean>
	{
		const fixed = this.planManager.fixedFolderForFolder(folderId);
		if (!fixed) {
			return true;
		}
		const affected = entries.some(entry => {
			if (entry.type === 'folder') {
				return true;
			}
			const plan = this.planManager.findPlan(entry.id);
			return plan !== null && this.planManager.fixedFolderOf(plan)?.id !== fixed.id;
		});
		if (!affected) {
			return true;
		}
		const groups = fixed.fixedGroups.map(group => SettingsGroups.labelOf(group)).join(', ');
		return this.confirmDialog.ask({
			message: `Move ${Plural.count(entries.length, 'item')} into "${fixed.name}"? Their ${groups} settings will be replaced by the folder's settings, and folders lose their own settings.`,
			confirmLabel: 'Move',
		});
	}

	private isInside(folder: Folder, ancestorId: string, folders: Folder[]): boolean
	{
		const seen = new Set<string>();
		let id = folder.parentId;
		while (id !== null && !seen.has(id)) {
			if (id === ancestorId) {
				return true;
			}
			seen.add(id);
			id = folders.find(f => f.id === id)?.parentId ?? null;
		}
		return false;
	}

}
