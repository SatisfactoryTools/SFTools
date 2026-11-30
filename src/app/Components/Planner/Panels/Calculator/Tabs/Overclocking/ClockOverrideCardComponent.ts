import {Component, Input, Output, EventEmitter, ChangeDetectionStrategy} from '@angular/core';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {faXmark} from '@fortawesome/free-solid-svg-icons';
import {ClockSpeedInputComponent} from '@src/Components/Planner/Panels/Calculator/Tabs/Overclocking/ClockSpeedInputComponent';
import {ClockOverrideKind} from '@src/Components/Planner/Panels/Calculator/Tabs/Overclocking/ClockOverrideKind';
import {ClockOverrideRow} from '@src/Components/Planner/Panels/Calculator/Tabs/Overclocking/ClockOverrideRow';
import {ItemPickerComponent} from '@src/Components/Common/ItemPickerComponent';
import {ItemPickerOption} from '@src/Components/Common/ItemPickerOption';

@Component({
	selector: 'clock-override-card',
	templateUrl: './ClockOverrideCardComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [ClockSpeedInputComponent, FaIconComponent, ItemPickerComponent],
})
export class ClockOverrideCardComponent
{

	public readonly faXmark = faXmark;

	@Input({required: true}) public heading = '';
	@Input({required: true}) public noun = '';
	@Input() public options: ItemPickerOption[] = [];
	@Input() public rows: ClockOverrideRow[] = [];
	@Output() public rowsChange = new EventEmitter<ClockOverrideRow[]>();

	public get nounLabel(): string
	{
		return this.noun.charAt(0).toUpperCase() + this.noun.slice(1);
	}

	/** Two rows for one class would silently let the later one win. */
	public optionsFor(row: ClockOverrideRow): ItemPickerOption[]
	{
		const taken = new Set(this.rows.map(other => other.className).filter(className => className !== row.className));
		return this.options.filter(option => !taken.has(option.value));
	}

	public onClassChange(row: ClockOverrideRow, value: string): void
	{
		row.className = value;
		this.rowsChange.emit(this.rows);
	}

	public onClockChange(row: ClockOverrideRow, value: number): void
	{
		row.clockSpeed = value;
		this.rowsChange.emit(this.rows);
	}

	public addRow(): void
	{
		this.rows.push(ClockOverrideKind.blankRow());
	}

	public removeRow(index: number): void
	{
		this.rows.splice(index, 1);
		// Always keep one blank row ready, so the add button stays optional.
		if (this.rows.length === 0) {
			this.rows.push(ClockOverrideKind.blankRow());
		}
		this.rowsChange.emit(this.rows);
	}

}
