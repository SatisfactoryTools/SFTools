import {Component, ChangeDetectionStrategy, Input, computed, signal} from '@angular/core';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {faIndustry} from '@fortawesome/free-solid-svg-icons';
import {CodexPlanRequests} from '@src/Components/Codex/CodexPlanRequests';

/** "Make this in a new plan", plus "Add to <plan>" when there is a plan to add it to (the open one, else the last one opened in this version). */
@Component({
	selector: 'codex-make-button',
	templateUrl: './CodexMakeButtonComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [FaIconComponent],
	styles: `
		:host {
			display: block;
		}
		.add-to {
			max-width: 100%;
			overflow: hidden;
			text-overflow: ellipsis;
			white-space: nowrap;
		}
	`,
})
export class CodexMakeButtonComponent
{

	public readonly faIndustry = faIndustry;

	private readonly itemSignal = signal('');

	@Input({required: true})
	public set itemClassName(value: string)
	{
		this.itemSignal.set(value);
	}

	protected readonly target = computed(() => this.requests.target());

	protected readonly alreadyInPlan = computed(() =>
		this.target()?.plan.requests.some(request => request.itemClassName === this.itemSignal()) ?? false,
	);

	public constructor(private readonly requests: CodexPlanRequests)
	{
	}

	protected planName(): string
	{
		return this.target()?.plan.name || 'Unnamed plan';
	}

	protected make(newPlan: boolean): void
	{
		this.requests.makeItem(this.itemSignal(), newPlan);
	}

}
