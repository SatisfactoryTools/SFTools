import {ChangeDetectionStrategy, Component, Signal, computed} from '@angular/core';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {faFolderOpen, faPlus, faSliders, faTableList} from '@fortawesome/free-solid-svg-icons';
import {PowerDrawComponent} from '@src/Components/Common/PowerDrawComponent';
import {PanelLayoutService} from '@src/Components/Planner/Panel/PanelLayoutService';
import {FolderSettingsDisclosure} from '@src/Components/Planner/Panels/Calculator/Folder/FolderSettingsDisclosure';
import {PlanIconResolver} from '@src/Model/Planner/PlanIconResolver';
import {GameIconComponent} from '@src/Components/Common/GameIconComponent';
import {FolderOverview} from '@src/Model/Planner/Breakdown/FolderOverview';
import {FolderOverviewService} from '@src/Model/Planner/Breakdown/FolderOverviewService';
import {Folder} from '@src/Model/Planner/Folder';
import {FolderContentsText} from '@src/Model/Planner/FolderContentsText';
import {PlanManager} from '@src/Model/Planner/PlanManager';
import {RateFormatter} from '@src/Model/RateFormatter';

/** What the empty canvas shows while a folder is open: a folder has no graph of its own. */
@Component({
	selector: 'folder-canvas-card',
	templateUrl: './FolderCanvasCardComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [FaIconComponent, PowerDrawComponent, GameIconComponent],
	styles: `
		:host { display: block; pointer-events: auto; width: min(28rem, 100%); }
		.folder-card { padding: 0.75rem 1rem; color: #c5d0db; background: rgba(var(--bs-dark-rgb), 0.92); border: 1px solid #6a7d91; }
		.folder-card-title { display: flex; align-items: center; gap: 0.5rem; font-size: 1.05rem; font-weight: 600; color: #fff; }
		.folder-card-title span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
		.folder-icon { color: #d6a35c; }
		.totals { display: flex; flex-wrap: wrap; gap: 0.25rem 1rem; margin: 0.5rem 0; }
		.totals .figure { font-weight: 600; color: #fff; }
		.plan-list { list-style: none; margin: 0 0 0.5rem; padding: 0; max-height: 12rem; overflow-y: auto; }
		.plan-list button { display: flex; align-items: center; gap: 0.4rem; width: 100%; padding: 0.15rem 0.25rem; background: none; border: 0; color: inherit; text-align: left; }
		.plan-list button:hover { background: rgba(255, 255, 255, 0.06); color: #fff; }
		.plan-list .name { flex-grow: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
		.plan-list .stat { font-size: 0.85em; color: #8fa3b6; white-space: nowrap; }
	`,
})
export class FolderCanvasCardComponent
{

	private static readonly LISTED_PLANS = 8;

	public readonly faFolderOpen = faFolderOpen;
	public readonly faPlus = faPlus;
	public readonly faSliders = faSliders;
	public readonly faTableList = faTableList;

	public readonly folder: Signal<Folder | null>;

	public readonly overview: Signal<FolderOverview | null> = computed(() => {
		const folder = this.folder();
		return folder ? this.overviewService.overview(folder) : null;
	});

	public readonly contentsText: Signal<string> = computed(() => {
		const folder = this.folder();
		return folder ? FolderContentsText.withFolders(this.planManager.folderContents(folder.id)) : '';
	});

	public readonly listedPlans = computed(() => (this.overview()?.plans ?? []).slice(0, FolderCanvasCardComponent.LISTED_PLANS));

	public readonly hiddenPlanCount = computed(() => Math.max(0, (this.overview()?.plans.length ?? 0) - FolderCanvasCardComponent.LISTED_PLANS));

	public constructor(
		private readonly planManager: PlanManager,
		private readonly overviewService: FolderOverviewService,
		private readonly layout: PanelLayoutService,
		private readonly folderSettings: FolderSettingsDisclosure,
		private readonly planIcons: PlanIconResolver,
		public readonly rateFormatter: RateFormatter,
	)
	{
		this.folder = planManager.activeFolder;
	}

	public iconOf(planId: string): string | null
	{
		const plan = this.planManager.findPlan(planId);
		return plan ? this.planIcons.iconHash(plan) : null;
	}

	public openPlan(planId: string): void
	{
		this.planManager.setActivePlan(planId);
	}

	public createPlan(): void
	{
		const folder = this.folder();
		if (folder) {
			const plan = this.planManager.createPlan('', folder.id);
			this.planManager.setActivePlan(plan.id);
		}
	}

	public openPlansTable(): void
	{
		this.layout.focusPanel('folder-plans');
	}

	public openSettings(): void
	{
		this.folderSettings.show(null);
		this.layout.focusPanel('calculator');
	}

}
