import {ChangeDetectionStrategy, Component, OnDestroy, Signal, computed, effect, untracked} from '@angular/core';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {faCaretDown, faCaretRight, faFolderOpen, faPlay, faPlus, faXmark} from '@fortawesome/free-solid-svg-icons';
import {AppTooltipDirective} from '@src/Components/Common/AppTooltipDirective';
import {InfoNoteComponent} from '@src/Components/Common/InfoNoteComponent';
import {PluralPipe} from '@src/Components/Common/PluralPipe';
import {PluralWordPipe} from '@src/Components/Common/PluralWordPipe';
import {FolderRecalculationProgress} from '@src/Components/Planner/FolderRecalculationProgress';
import {FolderRecalculationService} from '@src/Components/Planner/FolderRecalculationService';
import {FolderSettingsActions} from '@src/Components/Planner/Panels/Calculator/Folder/FolderSettingsActions';
import {FolderSettingsDisclosure} from '@src/Components/Planner/Panels/Calculator/Folder/FolderSettingsDisclosure';
import {PlannerActionsService} from '@src/Components/Planner/PlannerActionsService';
import {Folder} from '@src/Model/Planner/Folder';
import {FolderContentsText} from '@src/Model/Planner/FolderContentsText';
import {FolderGroupMode} from '@src/Model/Planner/FolderGroupMode';
import {Plan} from '@src/Model/Planner/Plan';
import {PlanManager} from '@src/Model/Planner/PlanManager';
import {SettingsGroup} from '@src/Model/Planner/SettingsGroup';
import {SettingsGroups} from '@src/Model/Planner/SettingsGroups';

/** Top of the Production request panel while a folder is open: what is inside, recalculation, and how the folder hands settings to its plans. */
@Component({
	selector: 'folder-header',
	templateUrl: './FolderHeaderComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [FaIconComponent, AppTooltipDirective, InfoNoteComponent, PluralPipe, PluralWordPipe],
	styles: `
		:host { display: block; padding: 0.5rem 0.5rem 0; }
		.folder-title { display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap; }
		.folder-name { font-size: 1.1rem; font-weight: 600; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
		.folder-icon { color: #d6a35c; }
		.disclosure { display: flex; align-items: center; gap: 0.4rem; width: 100%; margin-top: 0.4rem; padding: 0.3rem 0.4rem; background: rgba(255, 255, 255, 0.04); border: 1px solid rgba(255, 255, 255, 0.1); color: inherit; text-align: left; }
		.disclosure:hover { background: rgba(255, 255, 255, 0.07); }
		.disclosure-summary { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
		.disclosure-body { padding: 0.5rem 0.4rem 0.25rem; border: 1px solid rgba(255, 255, 255, 0.1); border-top: 0; }
		.choices { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 15rem), 1fr)); gap: 0.5rem; }
		.choice { padding: 0.5rem 0.6rem; background: rgba(var(--bs-dark-rgb), 0.6); border: 1px solid rgba(255, 255, 255, 0.12); display: flex; flex-direction: column; gap: 0.4rem; }
		.choice-title { font-weight: 600; }
		.choice-text { font-size: 0.875rem; color: #b9c6d3; flex-grow: 1; }
		.group-rows { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 16rem), 1fr)); gap: 0.3rem 1rem; }
		.group-row { display: flex; align-items: center; gap: 0.5rem; }
		.group-row label { flex: 0 0 6.5rem; }
		.group-row select { flex: 1 1 auto; min-width: 0; }
		.flash { animation: folder-flash 2.2s ease-out; }
		@keyframes folder-flash {
			0%, 30% { box-shadow: 0 0 0 2px #f0ad4e; background-color: rgba(240, 173, 78, 0.18); }
			100% { box-shadow: 0 0 0 2px transparent; }
		}
	`,
})
export class FolderHeaderComponent implements OnDestroy
{

	public readonly faCaretDown = faCaretDown;
	public readonly faCaretRight = faCaretRight;
	public readonly faFolderOpen = faFolderOpen;
	public readonly faPlay = faPlay;
	public readonly faPlus = faPlus;
	public readonly faXmark = faXmark;

	public readonly groups: readonly SettingsGroup[] = SettingsGroups.all;
	public readonly modeLabels = FolderSettingsActions.MODE_LABELS;
	public readonly modeHints = FolderSettingsActions.MODE_HINTS;

	public readonly folder: Signal<Folder | null>;

	public readonly contentsText: Signal<string> = computed(() => {
		const folder = this.folder();
		return folder ? FolderContentsText.withFolders(this.planManager.folderContents(folder.id)) : '';
	});

	public readonly empty: Signal<boolean> = computed(() => {
		const folder = this.folder();
		return folder === null || FolderContentsText.isEmpty(this.planManager.folderContents(folder.id));
	});

	public readonly summary: Signal<string> = computed(() => {
		const folder = this.folder();
		return folder ? this.actions.summary(folder.id) : '';
	});

	public readonly outdatedPlans: Signal<Plan[]> = computed(() => {
		const folder = this.folder();
		return folder ? this.recalculation.outdatedPlans(folder.id) : [];
	});

	public readonly skippedOutdatedPlans: Signal<Plan[]> = computed(() => {
		const folder = this.folder();
		return folder ? this.recalculation.skippedOutdatedPlans(folder.id) : [];
	});

	public readonly customSettingsBlocker: Signal<string | null> = computed(() => {
		const folder = this.folder();
		return folder ? this.planManager.customSettingsBlocker(folder.id) : null;
	});

	public readonly fixGroupsBlocker: Signal<string | null> = computed(() => {
		const folder = this.folder();
		return folder ? this.planManager.fixGroupsBlocker(folder.id) : null;
	});

	public readonly progress: Signal<FolderRecalculationProgress | null>;

	private flashTimer: ReturnType<typeof setTimeout> | null = null;

	public constructor(
		private readonly planManager: PlanManager,
		private readonly recalculation: FolderRecalculationService,
		private readonly actions: FolderSettingsActions,
		public readonly disclosure: FolderSettingsDisclosure,
		public readonly plannerActions: PlannerActionsService,
	)
	{
		this.folder = planManager.activeFolder;
		this.progress = recalculation.progress;
		// The highlight is a one-off pointer from the folder menu; it fades with its animation.
		effect(() => {
			if (this.disclosure.highlight() !== null) {
				untracked(() => {
					if (this.flashTimer !== null) {
						clearTimeout(this.flashTimer);
					}
					this.flashTimer = setTimeout(() => this.disclosure.clearHighlight(), 2400);
				});
			}
		});
	}

	public ngOnDestroy(): void
	{
		if (this.flashTimer !== null) {
			clearTimeout(this.flashTimer);
		}
	}

	public groupLabel(group: SettingsGroup): string
	{
		return SettingsGroups.labelOf(group);
	}

	public modesOf(group: SettingsGroup): FolderGroupMode[]
	{
		return group === 'resources' ? ['default', 'fixed', 'pool'] : ['default', 'fixed'];
	}

	public modeOf(group: SettingsGroup): FolderGroupMode
	{
		const folder = this.folder();
		return folder ? this.planManager.folderGroupMode(folder, group) : 'default';
	}

	public onModeChange(group: SettingsGroup, select: HTMLSelectElement): void
	{
		const folder = this.folder();
		if (!folder) {
			return;
		}
		const mode = select.value as FolderGroupMode;
		void this.actions.setGroupMode(folder.id, group, mode).then(() => {
			// A cancelled question leaves the old choice; the select has to show it again.
			select.value = this.modeOf(group);
		});
	}

	public useDefaults(): void
	{
		const folder = this.folder();
		if (folder) {
			this.planManager.enableFolderSettings(folder.id);
		}
	}

	public chooseShared(): void
	{
		const folder = this.folder();
		if (folder) {
			this.planManager.enableFolderSettings(folder.id);
			this.disclosure.show(null);
		}
	}

	public sharePool(): void
	{
		const folder = this.folder();
		if (folder) {
			void this.actions.sharePool(folder.id);
		}
	}

	public recalculate(): void
	{
		const folder = this.folder();
		if (folder) {
			void this.recalculation.run(folder.id);
		}
	}

	public cancelRecalculation(): void
	{
		this.recalculation.cancel();
	}

	public createPlan(): void
	{
		const folder = this.folder();
		if (folder) {
			const plan = this.planManager.createPlan('', folder.id);
			this.planManager.setActivePlan(plan.id);
		}
	}

}
