import {Component, ChangeDetectionStrategy, EventEmitter, Input, Output, Signal, computed, signal} from '@angular/core';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {faFolder, faLayerGroup} from '@fortawesome/free-solid-svg-icons';
import {ModalComponent} from '@src/Components/Common/ModalComponent';
import {MoveDestination} from '@src/Components/Planner/Panels/Plans/MoveDestination';
import {PlanTreeEntry} from '@src/Components/Planner/Panels/Plans/PlanTreeEntry';
import {PlanTreeMover} from '@src/Components/Planner/Panels/Plans/PlanTreeMover';
import {PlanManager} from '@src/Model/Planner/PlanManager';
import {PlanTreeFolder} from '@src/Model/Planner/PlanTreeFolder';
import {PlanTreePlan} from '@src/Model/Planner/PlanTreePlan';

@Component({
	selector: 'move-to-dialog',
	templateUrl: './MoveToDialogComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [ModalComponent, FaIconComponent],
	styles: `
		.move-card { width: min(420px, calc(100vw - 2rem)); }
		.destination-list { max-height: 50vh; overflow-y: auto; display: flex; flex-direction: column; gap: 2px; }
		.destination { display: flex; align-items: center; gap: 0.5rem; width: 100%; padding: 0.35rem 0.5rem; text-align: left; background: none; border: 1px solid transparent; color: inherit; }
		.destination:hover:not(:disabled) { background: rgba(255, 255, 255, 0.06); }
		.destination.picked { border-color: #f0ad4e; background: rgba(240, 173, 78, 0.12); }
		.destination:disabled { opacity: 0.5; }
		.destination .name { flex-grow: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
		.folder-icon { color: #d6a35c; }
		@media (max-width: 575.98px) {
			.move-card { width: 100%; }
		}
	`,
})
export class MoveToDialogComponent
{

	public readonly faFolder = faFolder;
	public readonly faLayerGroup = faLayerGroup;

	private readonly entriesSignal = signal<readonly PlanTreeEntry[]>([]);

	@Input({required: true}) public set entries(entries: readonly PlanTreeEntry[])
	{
		this.entriesSignal.set(entries);
	}

	@Input({required: true}) public title = '';

	@Output() public readonly done = new EventEmitter<string | null>();
	@Output() public readonly closed = new EventEmitter<void>();

	private readonly pickedSignal = signal<string | null | undefined>(undefined);
	public readonly picked: Signal<string | null | undefined> = this.pickedSignal.asReadonly();

	public readonly destinations: Signal<MoveDestination[]> = computed(() => {
		const entries = this.mover.withoutNested(this.entriesSignal());
		const currentFolders = new Set(entries.map(entry => this.mover.currentFolderOf(entry)));
		const destination = (folderId: string | null, name: string, depth: number): MoveDestination => ({
			folderId,
			name,
			depth,
			allowed: entries.some(entry => this.mover.canMoveInto(entry, folderId) && this.mover.currentFolderOf(entry) !== folderId),
			current: currentFolders.size === 1 && currentFolders.has(folderId),
		});
		const result: MoveDestination[] = [destination(null, 'Your plans (no folder)', 0)];
		const add = (node: PlanTreeFolder | PlanTreePlan, depth: number): void => {
			if (!('folder' in node)) {
				return;
			}
			result.push(destination(node.folder.id, node.folder.name, depth));
			node.entries.forEach(entry => add(entry, depth + 1));
		};
		this.planManager.planTree().entries.forEach(entry => add(entry, 1));
		return result;
	});

	public constructor(
		private readonly planManager: PlanManager,
		private readonly mover: PlanTreeMover,
	)
	{
	}

	public pick(destination: MoveDestination): void
	{
		if (destination.allowed) {
			this.pickedSignal.set(destination.folderId);
		}
	}

	public isPicked(destination: MoveDestination): boolean
	{
		return this.pickedSignal() === destination.folderId;
	}

	public move(): void
	{
		const picked = this.pickedSignal();
		if (picked !== undefined) {
			this.done.emit(picked);
		}
	}

}
