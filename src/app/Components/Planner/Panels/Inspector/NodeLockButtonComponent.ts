import {Component, ChangeDetectionStrategy, Input} from '@angular/core';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {faLock, faLockOpen} from '@fortawesome/free-solid-svg-icons';
import {AppTooltipDirective} from '@src/Components/Common/AppTooltipDirective';
import {PlannerActionsService} from '@src/Components/Planner/PlannerActionsService';
import {Node} from '@src/Model/Planner/Solver/Response/Node';

@Component({
	selector: 'node-lock-button',
	template: `<button
		class="btn btn-sm py-0 px-1"
		[class.btn-outline-warning]="node.locked"
		[class.btn-outline-secondary]="!node.locked"
		type="button"
		[tooltip]="lockTooltip" container="body" placement="left"
		(click)="toggleLock()"
	><fa-icon [icon]="node.locked ? faLock : faLockOpen" [fixedWidth]="true"></fa-icon></button>`,
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [FaIconComponent, AppTooltipDirective],
	styles: `:host { display: contents; }`,
})
export class NodeLockButtonComponent
{

	public readonly faLock = faLock;
	public readonly faLockOpen = faLockOpen;

	@Input({required: true}) public node!: Node;

	public constructor(private readonly actions: PlannerActionsService)
	{
	}

	public get lockTooltip(): string
	{
		return this.node.locked
			? 'Locked. Click to unlock.'
			: 'Not locked. Click to lock.';
	}

	public toggleLock(): void
	{
		this.actions.requestNodeLock({nodeIds: [this.node.id], locked: !this.node.locked});
	}

}
