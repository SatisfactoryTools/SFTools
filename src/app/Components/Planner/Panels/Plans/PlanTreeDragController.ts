import {ElementRef, Injectable, OnDestroy, Signal, signal} from '@angular/core';
import {ConfirmDialogService} from '@src/Components/Common/ConfirmDialogService';
import {PlannerContextMenuService} from '@src/Components/Planner/ContextMenu/PlannerContextMenuService';
import {DragItem} from '@src/Components/Planner/Panels/Plans/DragItem';
import {DropKind} from '@src/Components/Planner/Panels/Plans/DropKind';
import {DropPosition} from '@src/Components/Planner/Panels/Plans/DropPosition';
import {DropRow} from '@src/Components/Planner/Panels/Plans/DropRow';
import {DropTarget} from '@src/Components/Planner/Panels/Plans/DropTarget';
import {FolderItem} from '@src/Components/Planner/Panels/Plans/FolderItem';
import {LocalItem} from '@src/Components/Planner/Panels/Plans/LocalItem';
import {PlanCreator} from '@src/Components/Planner/Panels/Plans/PlanCreator';
import {PlanItem} from '@src/Components/Planner/Panels/Plans/PlanItem';
import {TreeItem} from '@src/Components/Planner/Panels/Plans/TreeItem';
import {NotificationService} from '@src/Model/NotificationService';
import {Folder} from '@src/Model/Planner/Folder';
import {PlanManager} from '@src/Model/Planner/PlanManager';
import {PlanNameResolver} from '@src/Model/Planner/PlanNameResolver';
import {SettingsGroups} from '@src/Model/Planner/SettingsGroups';
import {ActiveShareManager} from '@src/Model/Shares/ActiveShareManager';
import {VisitedShare} from '@src/Model/Shares/VisitedShare';
import {Plural} from '@src/Model/Plural';

/**
 * Moves plans and folders in the plans tree: HTML5 drag and drop for the mouse, LongPressDragDirective for touch.
 * Touch rows are hit-tested by their data-drop-id/data-drop-kind attributes; both paths share the drop logic.
 */
@Injectable()
export class PlanTreeDragController implements OnDestroy
{

	private static readonly AUTO_SCROLL_EDGE = 48;
	private static readonly AUTO_SCROLL_STEP = 8;
	private static readonly AUTO_SCROLL_INTERVAL_MS = 16;

	private dragItem: DragItem | null = null;
	private touchPoint: {x: number; y: number} | null = null;
	private autoScrollTimer: ReturnType<typeof setInterval> | null = null;
	private autoScrollSpeed = 0;

	private readonly dropTargetSignal = signal<DropTarget | null>(null);
	public readonly dropTarget: Signal<DropTarget | null> = this.dropTargetSignal.asReadonly();

	private readonly touchDragIdSignal = signal<string | null>(null);
	public readonly touchDragId: Signal<string | null> = this.touchDragIdSignal.asReadonly();

	public constructor(
		private readonly planManager: PlanManager,
		private readonly planNames: PlanNameResolver,
		private readonly activeShare: ActiveShareManager,
		private readonly confirmDialog: ConfirmDialogService,
		private readonly contextMenu: PlannerContextMenuService,
		private readonly notifications: NotificationService,
		private readonly elementRef: ElementRef<HTMLElement>,
	)
	{
	}

	public get dragging(): boolean
	{
		return this.dragItem !== null;
	}

	public ngOnDestroy(): void
	{
		this.stopAutoScroll();
	}

	public onDragStart(event: DragEvent, type: 'plan' | 'folder', id: string): void
	{
		this.dragItem = {type, id, source: 'account'};
		event.dataTransfer!.effectAllowed = 'move';
	}

	/** An icon inside a non-draggable subplan row can still start a native drag that bubbles here. */
	public onLocalDragStart(event: DragEvent, item: LocalItem): void
	{
		if (item.isSubplan) {
			event.preventDefault();
			return;
		}
		this.dragItem = {type: item.kind, id: item.id, source: 'local'};
		event.dataTransfer!.effectAllowed = 'move';
	}

	public onSharedDragStart(event: DragEvent, share: VisitedShare): void
	{
		this.dragItem = {type: share.type, id: share.share, source: 'shared', versionId: share.version.id};
		event.dataTransfer!.effectAllowed = 'copy';
	}

	public onDragOver(event: DragEvent, targetId: string, kind: DropKind): void
	{
		if (!this.dragItem) return;
		if (!this.dropAllowed(this.dragItem, targetId, kind)) {
			this.onDragLeave(targetId);
			return;
		}
		event.preventDefault();
		event.dataTransfer!.dropEffect = this.dragItem.source === 'shared' ? 'copy' : 'move';
		this.dropTargetSignal.set({
			id: targetId,
			position: this.dragItem.source === 'account'
				? this.positionAt(event.currentTarget as HTMLElement, event.clientY, kind, this.insideAllowed(this.dragItem, kind))
				: 'inside',
		});
	}

	public onDragLeave(targetId: string): void
	{
		if (this.dropTarget()?.id === targetId) {
			this.dropTargetSignal.set(null);
		}
	}

	public dropPositionOf(id: string): DropPosition | null
	{
		const target = this.dropTarget();
		return target?.id === id ? target.position : null;
	}

	public onDrop(event: DragEvent, target: TreeItem | null): void
	{
		event.preventDefault();
		this.performDrop(target);
	}

	public onDragEnd(): void
	{
		this.dragItem = null;
		this.dropTargetSignal.set(null);
		this.touchDragIdSignal.set(null);
		this.stopAutoScroll();
	}

	/** Only marks the row: the drag starts on the first move, which also dismisses the long-press context menu. */
	public onTouchDragPick(type: 'plan' | 'folder', id: string): void
	{
		this.dragItem = {type, id, source: 'account'};
		this.touchDragIdSignal.set(id);
	}

	public onLocalTouchDragPick(item: LocalItem): void
	{
		this.dragItem = {type: item.kind, id: item.id, source: 'local'};
		this.touchDragIdSignal.set(item.id);
	}

	public onSharedTouchDragPick(share: VisitedShare): void
	{
		this.dragItem = {type: share.type, id: share.share, source: 'shared', versionId: share.version.id};
		this.touchDragIdSignal.set(share.share);
	}

	public onTouchDragMove(touch: Touch): void
	{
		if (!this.dragItem) {
			return;
		}
		this.contextMenu.close();
		this.touchPoint = {x: touch.clientX, y: touch.clientY};
		this.updateTouchDropTarget();
		this.updateAutoScroll(touch.clientY);
	}

	public onTouchDragDrop(touch: Touch, items: TreeItem[]): void
	{
		this.stopAutoScroll();
		const hit = this.rowUnder(touch.clientX, touch.clientY);
		const item = this.dragItem;
		this.touchDragIdSignal.set(null);
		if (!item || !hit) {
			this.onDragEnd();
			return;
		}
		if (hit.kind === 'root') {
			this.performDrop(null);
			return;
		}
		const target = items.find(row => row.type !== 'input' && (row.type === 'plan' ? row.plan.id : row.id) === hit.id);
		if (!target) {
			this.onDragEnd();
			return;
		}
		this.performDrop(target);
	}

	private performDrop(target: TreeItem | null): void
	{
		const drop = this.dropTarget();
		this.dropTargetSignal.set(null);
		const item = this.dragItem;
		this.dragItem = null;
		if (!item) return;

		if (item.source !== 'account') {
			const folderId = this.crossSectionFolder(target);
			if (folderId === undefined) return;
			if (item.source === 'local') {
				this.planManager.moveLocalToAccount(item.id, item.type, folderId);
				this.notifications.showSuccess('Moved to your plans.');
			} else {
				this.activeShare.addToMyPlans(item.id, folderId);
			}
			return;
		}

		if (target === null || target.type === 'input') {
			if (this.dropAllowed(item, PlanCreator.ROOT_SECTION, 'root')) {
				this.dropInto(item, null);
			}
			return;
		}
		if (!this.dropAllowed(item, target.type === 'plan' ? target.plan.id : target.id, target.type)) {
			return;
		}
		const position = drop?.position ?? 'inside';
		if (target.type === 'folder' && position === 'inside') {
			if (item.id !== target.id) {
				this.dropInto(item, target.id);
			}
			return;
		}
		if (target.type === 'plan' && position === 'inside' && item.type === 'plan') {
			void this.confirmPlanMove(item.id, null, target.plan.id).then(confirmed => {
				if (confirmed) {
					this.planManager.placePlan(item.id, null, target.plan.id, null);
				}
			});
			return;
		}
		this.dropBeside(item, target, position === 'after');
	}

	private updateTouchDropTarget(): void
	{
		const item = this.dragItem;
		const point = this.touchPoint;
		if (!item || !point) {
			return;
		}
		const hit = this.rowUnder(point.x, point.y);
		if (!hit || !this.dropAllowed(item, hit.id, hit.kind)) {
			this.dropTargetSignal.set(null);
			return;
		}
		this.dropTargetSignal.set({
			id: hit.id,
			position: item.source === 'account'
				? this.positionAt(hit.element, point.y, hit.kind, this.insideAllowed(item, hit.kind))
				: 'inside',
		});
	}

	private rowUnder(x: number, y: number): DropRow | null
	{
		const element = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-drop-id]') ?? null;
		const id = element?.dataset['dropId'];
		const kind = element?.dataset['dropKind'];
		if (!element || !id || !kind) {
			return null;
		}
		return {id, kind: kind as DropKind, element};
	}

	/** The list moves under a still finger, so the row under it is re-checked on every step. */
	private updateAutoScroll(clientY: number): void
	{
		const container = this.scrollContainer();
		if (!container) {
			return;
		}
		const rect = container.getBoundingClientRect();
		const edge = PlanTreeDragController.AUTO_SCROLL_EDGE;
		const step = PlanTreeDragController.AUTO_SCROLL_STEP;
		const speed = clientY - rect.top < edge ? -step : rect.bottom - clientY < edge ? step : 0;
		if (speed === 0) {
			this.stopAutoScroll();
			return;
		}
		this.autoScrollSpeed = speed;
		if (this.autoScrollTimer === null) {
			this.autoScrollTimer = setInterval(() => {
				container.scrollTop += this.autoScrollSpeed;
				this.updateTouchDropTarget();
			}, PlanTreeDragController.AUTO_SCROLL_INTERVAL_MS);
		}
	}

	private stopAutoScroll(): void
	{
		if (this.autoScrollTimer !== null) {
			clearInterval(this.autoScrollTimer);
			this.autoScrollTimer = null;
		}
		this.touchPoint = null;
	}

	private scrollContainer(): HTMLElement | null
	{
		let element: HTMLElement | null = this.elementRef.nativeElement.parentElement;
		while (element) {
			const overflow = getComputedStyle(element).overflowY;
			if (overflow === 'auto' || overflow === 'scroll') {
				return element;
			}
			element = element.parentElement;
		}
		return null;
	}

	private dropAllowed(item: DragItem, targetId: string, kind: DropKind): boolean
	{
		if (item.source !== 'account') {
			if (item.source === 'shared' && !this.activeShare.isShareVersionActive(item.versionId ?? '')) {
				return false;
			}
			return kind !== 'plan' || this.planManager.plans().some(p => p.id === targetId && p.parentPlanId === null);
		}
		if (targetId === item.id) {
			return false;
		}
		if (kind !== 'plan') {
			return true;
		}
		const target = this.planManager.plans().find(p => p.id === targetId);
		if (item.type === 'folder') {
			return target !== undefined && target.parentPlanId === null;
		}
		return target !== undefined && !this.isInsidePlan(target.id, item.id);
	}

	private isInsidePlan(planId: string, ancestorId: string): boolean
	{
		const plans = this.planManager.plans();
		const seen = new Set<string>();
		let current: string | null = planId;
		while (current !== null && !seen.has(current)) {
			if (current === ancestorId) {
				return true;
			}
			seen.add(current);
			current = plans.find(p => p.id === current)?.parentPlanId ?? null;
		}
		return false;
	}

	private insideAllowed(item: DragItem, kind: DropKind): boolean
	{
		return kind !== 'plan' || item.type === 'plan';
	}

	private positionAt(row: HTMLElement, clientY: number, kind: DropKind, insideAllowed: boolean): DropPosition
	{
		if (kind === 'root') {
			return 'inside';
		}
		const fraction = (clientY - row.getBoundingClientRect().top) / Math.max(1, row.offsetHeight);
		if (!insideAllowed) {
			return fraction < 0.5 ? 'before' : 'after';
		}
		return fraction < 0.25 ? 'before' : fraction > 0.75 ? 'after' : 'inside';
	}

	private crossSectionFolder(target: TreeItem | null): string | null | undefined
	{
		if (target === null || target.type === 'input') {
			return null;
		}
		if (target.type === 'folder') {
			return target.id;
		}
		return target.plan.parentPlanId === null ? target.plan.folderId : undefined;
	}

	private dropInto(item: DragItem, folderId: string | null): void
	{
		if (item.type === 'plan') {
			void this.confirmPlanMove(item.id, folderId, null).then(confirmed => {
				if (confirmed) {
					this.planManager.movePlan(item.id, folderId);
				}
			});
		} else {
			void this.confirmFolderMove(item.id, folderId).then(confirmed => {
				if (confirmed) {
					this.planManager.moveFolder(item.id, folderId);
				}
			});
		}
	}

	private dropBeside(item: DragItem, target: FolderItem | PlanItem, after: boolean): void
	{
		if (target.type === 'plan' && target.plan.parentPlanId !== null) {
			const targetPlan = target.plan;
			if (item.type !== 'plan') {
				this.dropInto(item, this.planManager.folderIdOfPlan(targetPlan));
				return;
			}
			const siblings = this.planManager.siblingPlans(targetPlan.folderId, targetPlan.parentPlanId).filter(p => p.id !== item.id);
			const index = siblings.findIndex(p => p.id === targetPlan.id);
			void this.confirmPlanMove(item.id, targetPlan.folderId, targetPlan.parentPlanId).then(confirmed => {
				if (confirmed) {
					this.planManager.placePlan(item.id, targetPlan.folderId, targetPlan.parentPlanId, index < 0 ? null : index + (after ? 1 : 0));
				}
			});
			return;
		}

		const targetId = target.type === 'folder' ? target.id : target.plan.id;
		const folderId = target.type === 'folder'
			? this.planManager.folders().find(f => f.id === target.id)?.parentId ?? null
			: target.plan.folderId;
		const siblings = this.planManager.siblingEntries(folderId).filter(e => e.id !== item.id);
		const index = siblings.findIndex(e => e.id === targetId);
		const position = index < 0 ? null : index + (after ? 1 : 0);
		if (item.type === 'folder') {
			void this.confirmFolderMove(item.id, folderId).then(confirmed => {
				if (confirmed) {
					this.planManager.placeFolder(item.id, folderId, position);
				}
			});
		} else {
			void this.confirmPlanMove(item.id, folderId, null).then(confirmed => {
				if (confirmed) {
					this.planManager.placePlan(item.id, folderId, null, position);
				}
			});
		}
	}

	private async confirmPlanMove(planId: string, folderId: string | null, parentPlanId: string | null): Promise<boolean>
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

	private async confirmFolderMove(folderId: string, newParentId: string | null): Promise<boolean>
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
