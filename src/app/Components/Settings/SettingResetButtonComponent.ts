import {Component, ChangeDetectionStrategy, ElementRef, Input, afterRenderEffect} from '@angular/core';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {faRotateLeft} from '@fortawesome/free-solid-svg-icons';
import {AppTooltipDirective} from '@src/Components/Common/AppTooltipDirective';
import {SettingsJumpService} from '@src/Components/Settings/SettingsJumpService';
import {SettingsCategory} from '@src/Model/Settings/SettingsCategory';
import {SettingsManager} from '@src/Model/Settings/SettingsManager';
import {ReducedMotion} from '@src/Model/ReducedMotion';

/** Shows only while the setting differs from its default, so it doubles as the "changed" marker. */
@Component({
	selector: 'setting-reset-button',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [AppTooltipDirective, FaIconComponent],
	template: `
		@if (!isDefault) {
			<button
				type="button"
				class="btn btn-link btn-sm p-0 lh-1 setting-reset"
				tooltip="Reset to default" container="body" placement="top"
				aria-label="Reset to default"
				(click)="$event.preventDefault(); reset()"
			><fa-icon [icon]="faRotateLeft"></fa-icon></button>
		}
	`,
	styles: [`
		:host {
			display: inline-flex;
			vertical-align: middle;
			margin-left: 0.4rem;
		}
		.setting-reset {
			color: #8fa3b8;
			font-size: 0.8rem;
			text-decoration: none;
		}
		.setting-reset:hover {
			color: var(--sf-orange-text);
		}
	`],
})
export class SettingResetButtonComponent
{

	@Input({required: true}) public category!: SettingsCategory;
	@Input({required: true}) public field = '';
	@Input() public key: string | null = null;

	public readonly faRotateLeft = faRotateLeft;

	public constructor(
		private readonly settings: SettingsManager,
		jump: SettingsJumpService,
		host: ElementRef<HTMLElement>,
	)
	{
		// The reset button sits in every setting's row, so it is the one place that knows where a setting is drawn.
		afterRenderEffect(() => {
			const target = jump.target();
			if (target === null || target !== SettingsJumpService.keyOf(this.category, this.field, this.key)) {
				return;
			}
			jump.clear();
			const row = host.nativeElement.parentElement?.closest<HTMLElement>('.form-check, .mb-3, [class*="col-"]') ?? host.nativeElement.parentElement;
			if (row === null) {
				return;
			}
			// Later than the router's own scroll to the top of the new page, which would undo this one.
			setTimeout(() => {
				row.scrollIntoView({block: 'center', behavior: ReducedMotion.scrollBehavior()});
				row.classList.remove('setting-jump');
				void row.offsetWidth;
				row.classList.add('setting-jump');
				setTimeout(() => row.classList.remove('setting-jump'), 2400);
			}, 150);
		});
	}

	public get isDefault(): boolean
	{
		return this.settings.isFieldDefault(this.category, this.field, this.key);
	}

	public reset(): void
	{
		this.settings.resetField(this.category, this.field, this.key);
	}

}
