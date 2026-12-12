import {Component, ChangeDetectionStrategy, computed} from '@angular/core';
import {PanelLayoutService} from '@src/Components/Planner/Panel/PanelLayoutService';
import {FolderCanvasCardComponent} from '@src/Components/Planner/CanvasHint/FolderCanvasCardComponent';
import {HotkeyService} from '@src/Model/Hotkeys/HotkeyService';
import {PlanManager} from '@src/Model/Planner/PlanManager';

@Component({
	selector: 'planner-canvas-hint',
	imports: [FolderCanvasCardComponent],
	template: `
		@if (phoneStart()) {
			<div class="canvas-hint phone-start">
				<button type="button" class="btn btn-primary" (click)="openRequest()">Pick what you want to make</button>
				@if (hasPlans()) {
					<div class="mt-2">or <button type="button" class="btn btn-link p-0 align-baseline" (click)="openPlans()">open one of your plans</button></div>
				}
			</div>
		} @else if (folderOpen()) {
			<folder-canvas-card/>
		} @else if (text(); as hint) {
			<div class="canvas-hint">{{ hint }}</div>
		}
	`,
	changeDetection: ChangeDetectionStrategy.Eager,
	styles: `
		:host {
			display: flex;
			align-items: center;
			justify-content: center;
			height: 100%;
			padding: 1rem;
			pointer-events: none;
		}
		.canvas-hint {
			max-width: 24rem;
			padding: 0.75rem 1rem;
			text-align: center;
			color: #c5d0db;
			background: rgba(var(--bs-dark-rgb), 0.85);
			border: 1px dashed #6a7d91;
		}
		.phone-start {
			pointer-events: auto;
		}
		/* On a phone the zoom buttons sit bottom-left; the folder card stays above them. */
		:host(.phone-folder) {
			align-items: flex-start;
		}
	`,
	host: {
		'[class.phone-folder]': 'folderOpen() && layout.isMobile()',
	},
})
export class PlannerCanvasHintComponent
{

	public readonly phoneStart = computed(() => this.layout.isMobile()
		&& this.planManager.activePlan() === null
		&& this.planManager.activeFolder() === null);

	public readonly folderOpen = computed(() => this.planManager.activeFolder() !== null);

	public readonly hasPlans = computed(() => this.planManager.plans().length > 0 || this.planManager.localPlans().length > 0);

	public readonly text = computed<string | null>(() => {
		if (this.planManager.activeFolder() !== null) {
			return null;
		}
		const plan = this.planManager.activePlan();
		if (!plan) {
			return 'Pick what you want to make in the Production request panel. The factory shows up here.';
		}
		if ((plan.graph?.nodes.length ?? 0) > 0) {
			return null;
		}
		if (this.planManager.activePlanReadOnly()) {
			return 'This plan is empty.';
		}
		if (!plan.requests.some(request => request.itemClassName !== '')) {
			return 'Add an item in the Production request panel and the factory shows up here. ' + this.byHandText();
		}
		if (this.planManager.activeSettings()?.calculationMode !== 'automatic') {
			return 'Press Calculate to build the factory.';
		}
		return null;
	});

	public constructor(
		private readonly planManager: PlanManager,
		private readonly hotkeys: HotkeyService,
		public readonly layout: PanelLayoutService,
	)
	{
	}

	public openRequest(): void
	{
		this.layout.setMobilePanel('calculator');
	}

	public openPlans(): void
	{
		this.layout.setMobileDrawerOpen(true);
	}

	private byHandText(): string
	{
		if (this.layout.isMobile()) {
			return 'Or press and hold here to add nodes by hand.';
		}
		const key = this.hotkeys.label('graph.addNode');
		return key === '' ? 'Or right‑click here to add nodes by hand.' : `Or press ${key} or right‑click here to add nodes by hand.`;
	}

}
