import {Injectable} from '@angular/core';
import {firstValueFrom} from 'rxjs';
import {PlansApiService} from '@src/Model/API/PlansApiService';
import {VersionsApiService} from '@src/Model/API/VersionsApiService';
import {FolderTreeSchema} from '@src/Model/API/Schema/Plans/FolderTreeSchema';
import {PlanSchema} from '@src/Model/API/Schema/Plans/PlanSchema';
import {Version} from '@src/Model/API/Schema/Version';
import {AccountPlansExport} from '@src/Model/Account/AccountPlansExport';
import {VersionManager} from '@src/Model/Data/VersionManager';
import {FileDownloader} from '@src/Model/Export/FileDownloader';
import {PlanFileRoot} from '@src/Model/PlanFiles/PlanFileRoot';
import {PlanFileWriter} from '@src/Model/PlanFiles/PlanFileWriter';
import {PortableFolderNode} from '@src/Model/Shares/PortableFolderNode';
import {PortablePlanNode} from '@src/Model/Shares/PortablePlanNode';
import {ZipEntry} from '@src/Model/Zip/ZipEntry';
import {ZipWriter} from '@src/Model/Zip/ZipWriter';

/** One .sft per game version (the format holds a single version); several versions go into one .zip so the browser makes a single download. */
@Injectable({providedIn: 'root'})
export class AccountPlansExporter
{

	public constructor(
		private readonly plansApi: PlansApiService,
		private readonly versionsApi: VersionsApiService,
		private readonly versionManager: VersionManager,
		private readonly writer: PlanFileWriter,
		private readonly downloader: FileDownloader,
	)
	{
	}

	public async exportAll(): Promise<AccountPlansExport>
	{
		const counts = await firstValueFrom(this.versionsApi.planCounts());
		const encoder = new TextEncoder();
		const entries: ZipEntry[] = [];
		for (const versionId of Object.keys(counts.versions)) {
			const version = this.versionManager.findById(versionId) ?? await firstValueFrom(this.versionsApi.getVersion(versionId));
			const tree = await firstValueFrom(this.plansApi.listPlans(versionId));
			const roots: PlanFileRoot[] = [
				...tree.folders.map(folder => ({type: 'folder' as const, node: this.folderNode(folder)})),
				...tree.plans.map(plan => ({type: 'plan' as const, node: this.planNode(plan)})),
			];
			if (roots.length === 0) {
				continue;
			}
			const content = await this.writer.write(roots, version);
			entries.push({name: this.uniqueName(this.fileName(version), entries), data: encoder.encode(content)});
		}
		if (entries.length === 0) {
			return {files: [], versionCount: 0, savedPaths: []};
		}
		const single = entries.length === 1;
		const fileName = single ? entries[0].name : `satisfactory-tools-plans-${this.date()}.zip`;
		const blob = single ? new Blob([entries[0].data as BlobPart], {type: 'application/octet-stream'}) : ZipWriter.write(entries);
		const savedPath = await this.downloader.download(blob, fileName);
		return {files: [fileName], versionCount: entries.length, savedPaths: savedPath === null ? [] : [savedPath]};
	}

	private uniqueName(name: string, entries: ZipEntry[]): string
	{
		const taken = new Set(entries.map(entry => entry.name));
		let candidate = name;
		for (let i = 2; taken.has(candidate); i++) {
			candidate = name.replace(/\.sft$/, ` (${i}).sft`);
		}
		return candidate;
	}

	private date(): string
	{
		const now = new Date();
		return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
	}

	private fileName(version: Version): string
	{
		return this.downloader.safeName(`Satisfactory Tools plans - ${version.name} - ${this.date()}`, 'sft', 'Satisfactory Tools plans');
	}

	private folderNode(folder: FolderTreeSchema): PortableFolderNode
	{
		return {
			id: folder.id,
			name: folder.name,
			data: folder.data,
			children: folder.children.map(child => this.folderNode(child)),
			plans: folder.plans.map(plan => this.planNode(plan)),
		};
	}

	private planNode(plan: PlanSchema): PortablePlanNode
	{
		return {
			id: plan.id,
			name: plan.name,
			data: plan.data,
			subplans: (plan.subplans ?? []).map(subplan => this.planNode(subplan)),
		};
	}

}
