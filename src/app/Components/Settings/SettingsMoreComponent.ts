import {Component, ChangeDetectionStrategy, Input, effect, signal} from '@angular/core';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {faChevronDown, faChevronRight} from '@fortawesome/free-solid-svg-icons';
import {SettingsFieldRef} from '@src/Components/Settings/SettingsFieldRef';
import {SettingsJumpService} from '@src/Components/Settings/SettingsJumpService';
import {SettingsManager} from '@src/Model/Settings/SettingsManager';

/** Fine-tuning fields behind a toggle. Starts open when one of them is changed, so a changed setting is never hidden. */
@Component({
	selector: 'settings-more',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [FaIconComponent],
	template: `
		<button type="button" class="btn btn-link btn-sm p-0 more-toggle" [attr.aria-expanded]="isOpen" (click)="toggle()">
			<fa-icon [icon]="isOpen ? faChevronDown : faChevronRight" [fixedWidth]="true"></fa-icon>
			{{ label }}
			@if (changedCount > 0) {
				<span class="text-secondary">· {{ changedCount }} changed</span>
			}
		</button>
		@if (isOpen) {
			<div class="more-body">
				<ng-content></ng-content>
			</div>
		}
	`,
	styles: [`
		:host {
			display: block;
			margin-top: 0.5rem;
		}
		.more-toggle {
			text-decoration: none;
		}
		.more-body {
			margin-top: 0.75rem;
			padding-left: 0.9rem;
			border-left: 2px solid rgba(255, 255, 255, 0.08);
		}
	`],
})
export class SettingsMoreComponent
{

	public readonly faChevronDown = faChevronDown;
	public readonly faChevronRight = faChevronRight;

	@Input() public label = 'More options';
	@Input({required: true}) public fields: readonly SettingsFieldRef[] = [];

	private readonly explicitOpenSignal = signal<boolean | null>(null);

	public constructor(
		private readonly settings: SettingsManager,
		jump: SettingsJumpService,
	)
	{
		effect(() => {
			if (this.fields.some(ref => jump.targets(ref.category, ref.field))) {
				this.explicitOpenSignal.set(true);
			}
		});
	}

	public get changedCount(): number
	{
		return this.fields.filter(ref => !this.settings.isFieldDefault(ref.category, ref.field)).length;
	}

	public get isOpen(): boolean
	{
		return this.explicitOpenSignal() ?? this.changedCount > 0;
	}

	public toggle(): void
	{
		this.explicitOpenSignal.set(!this.isOpen);
	}

}
