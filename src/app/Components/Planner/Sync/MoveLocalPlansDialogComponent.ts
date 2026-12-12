import {Component, ChangeDetectionStrategy, Signal, computed, signal} from '@angular/core';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {faFolder, faLaptop} from '@fortawesome/free-solid-svg-icons';
import {FocusOnInitDirective} from '@src/Components/Common/FocusOnInitDirective';
import {ModalComponent} from '@src/Components/Common/ModalComponent';
import {PluralPipe} from '@src/Components/Common/PluralPipe';
import {LocalPlanEntry} from '@src/Components/Planner/Sync/LocalPlanEntry';
import {AppPlatform} from '@src/Model/Desktop/AppPlatform';
import {NotificationService} from '@src/Model/NotificationService';
import {PlanManager} from '@src/Model/Planner/PlanManager';
import {PlanNameResolver} from '@src/Model/Planner/PlanNameResolver';
import {PlanTreeFolder} from '@src/Model/Planner/PlanTreeFolder';
import {PlanTreePlan} from '@src/Model/Planner/PlanTreePlan';
import {AppStorage} from '@src/Model/Storage/AppStorage';

/** Asked once per game version: after signing in, the plans made on this device stay apart until they are moved. */
@Component({
	selector: 'move-local-plans-dialog',
	templateUrl: './MoveLocalPlansDialogComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [ModalComponent, FaIconComponent, FocusOnInitDirective, PluralPipe],
	styles: `
		.move-card { width: min(480px, calc(100vw - 2rem)); }
		.entry-list { max-height: 50vh; overflow-y: auto; }
		.entry { display: flex; align-items: center; gap: 0.5rem; padding: 0.35rem 0.25rem; }
		.entry .name { flex-grow: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
		@media (max-width: 575.98px) {
			.move-card { width: 100%; }
		}
	`,
})
export class MoveLocalPlansDialogComponent
{

	private static readonly ASKED_KEY = 'sftools.movePlansAsked.';

	public readonly faFolder = faFolder;
	public readonly faLaptop = faLaptop;

	private readonly answeredSignal = signal<ReadonlySet<string>>(new Set());

	private readonly choosingSignal = signal(false);
	public readonly choosing: Signal<boolean> = this.choosingSignal.asReadonly();

	private readonly unselectedSignal = signal<ReadonlySet<string>>(new Set());

	public readonly entries: Signal<LocalPlanEntry[]> = computed(() =>
		this.planManager.localPlanTree().entries.map(entry => 'folder' in entry ? this.folderEntry(entry) : this.planEntry(entry)));

	public readonly planCount: Signal<number> = computed(() => this.entries().reduce((sum, entry) => sum + entry.planCount, 0));

	public readonly accountEmpty: Signal<boolean> = computed(() => this.planManager.planTree().entries.length === 0);

	public readonly visible: Signal<boolean> = computed(() => {
		const versionId = this.planManager.loadedForActiveVersion() ? this.versionId() : null;
		return versionId !== null
			&& this.planManager.isAuthenticated()
			&& !this.planManager.loadFailed()
			&& this.entries().length > 0
			&& !this.answeredSignal().has(versionId)
			&& this.storage.getItem(MoveLocalPlansDialogComponent.ASKED_KEY + versionId) === null;
	});

	public readonly selectedCount: Signal<number> = computed(() =>
		this.entries().filter(entry => !this.unselectedSignal().has(entry.id)).reduce((sum, entry) => sum + entry.planCount, 0));

	public constructor(
		private readonly planManager: PlanManager,
		private readonly planNames: PlanNameResolver,
		private readonly storage: AppStorage,
		private readonly notifications: NotificationService,
		protected readonly platform: AppPlatform,
	)
	{
	}

	public isSelected(id: string): boolean
	{
		return !this.unselectedSignal().has(id);
	}

	public toggle(id: string): void
	{
		const next = new Set(this.unselectedSignal());
		if (!next.delete(id)) {
			next.add(id);
		}
		this.unselectedSignal.set(next);
	}

	public choose(): void
	{
		this.unselectedSignal.set(new Set());
		this.choosingSignal.set(true);
	}

	public back(): void
	{
		this.choosingSignal.set(false);
	}

	public moveAll(): void
	{
		this.finish(this.planManager.moveAllLocalToAccount());
	}

	public moveSelected(): void
	{
		const ids = this.entries().map(entry => entry.id).filter(id => this.isSelected(id));
		this.finish(this.planManager.moveAllLocalToAccount(ids));
	}

	public notNow(): void
	{
		this.answer();
		this.notifications.showSuccess(`Your plans stay on ${this.platform.device}. To move them later, use the menu of "On this device" in the Plans panel.`, 8000);
	}

	private finish(moved: number): void
	{
		this.answer();
		if (moved > 0) {
			this.notifications.showSuccess(moved === 1 ? 'Moved 1 plan to your plans.' : `Moved ${moved} plans to your plans.`);
		}
	}

	private answer(): void
	{
		const versionId = this.versionId();
		this.choosingSignal.set(false);
		if (versionId === null) {
			return;
		}
		this.storage.setItem(MoveLocalPlansDialogComponent.ASKED_KEY + versionId, '1');
		this.answeredSignal.update(answered => new Set([...answered, versionId]));
	}

	private versionId(): string | null
	{
		return this.planManager.activeVersionId();
	}

	private planEntry(entry: PlanTreePlan): LocalPlanEntry
	{
		return {id: entry.plan.id, name: this.planNames.displayName(entry.plan), folder: false, planCount: 1};
	}

	private folderEntry(entry: PlanTreeFolder): LocalPlanEntry
	{
		const count = (folder: PlanTreeFolder): number => folder.plans.length + folder.children.reduce((sum, child) => sum + count(child), 0);
		return {id: entry.folder.id, name: entry.folder.name, folder: true, planCount: count(entry)};
	}

}
