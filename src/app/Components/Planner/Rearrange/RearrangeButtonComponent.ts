import {Component, ChangeDetectionStrategy, Input, Signal, computed} from '@angular/core';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {faDiagramProject, faSitemap, faEllipsis} from '@fortawesome/free-solid-svg-icons';
import {BsDropdownModule} from 'ngx-bootstrap/dropdown';
import {AppTooltipDirective} from '@src/Components/Common/AppTooltipDirective';
import {PlannerActionsService} from '@src/Components/Planner/PlannerActionsService';
import {RearrangeMenuState} from '@src/Components/Planner/Rearrange/RearrangeMenuState';
import {RearrangeOptionsComponent} from '@src/Components/Planner/Rearrange/RearrangeOptionsComponent';
import {HotkeyService} from '@src/Model/Hotkeys/HotkeyService';
import {PlanManager} from '@src/Model/Planner/PlanManager';

@Component({
	selector: 'rearrange-button',
	templateUrl: './RearrangeButtonComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [BsDropdownModule, FaIconComponent, AppTooltipDirective, RearrangeOptionsComponent],
	styles: [`
		.rearrange-menu {
			width: min(340px, calc(100vw - 16px));
			max-height: calc(100dvh - 140px);
			overflow-y: auto;
			padding: 10px;
		}
		.btn {
			white-space: nowrap;
		}
	`],
})
export class RearrangeButtonComponent
{

	/** Folders have no graph to rearrange, only the starting layout for new plans. */
	@Input() public folder = false;

	/** Phones: one ⋯ button holds Rearrange and the options, so the toolbar fits on one row. */
	@Input() public compact = false;

	public readonly faEllipsis = faEllipsis;

	public readonly faSitemap = faSitemap;
	public readonly faDiagramProject = faDiagramProject;

	public readonly hasGraph: Signal<boolean>;

	public constructor(
		public readonly state: RearrangeMenuState,
		public readonly actions: PlannerActionsService,
		public readonly hotkeys: HotkeyService,
		planManager: PlanManager,
	)
	{
		this.hasGraph = computed(() => (planManager.activePlan()?.graph?.nodes.length ?? 0) > 0);
	}

	public relayout(): void
	{
		this.actions.requestRelayout();
	}

}
