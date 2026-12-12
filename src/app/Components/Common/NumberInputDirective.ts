import {Directive, ElementRef, OnDestroy, Signal, booleanAttribute, effect, forwardRef, input, numberAttribute, output, signal, untracked} from '@angular/core';
import {ControlValueAccessor, NG_VALUE_ACCESSOR} from '@angular/forms';
import {NumberText} from '@src/Model/NumberText';
import {RateFormatter} from '@src/Model/RateFormatter';
import {SettingsManager} from '@src/Model/Settings/SettingsManager';

/** Native number inputs read "12,5" as 125 on an English page whatever the user's locale and change on the mouse wheel, so number fields are text parsed here. */
@Directive({
	selector: 'input[numberInput]',
	providers: [{provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => NumberInputDirective), multi: true}],
	host: {
		'type': 'text',
		'autocomplete': 'off',
		'spellcheck': 'false',
		'[attr.inputmode]': 'integer() ? "numeric" : "decimal"',
		'[class.is-invalid]': 'invalid()',
		'(input)': 'onInput()',
		'(change)': 'onCommit()',
		'(focus)': 'onFocus()',
		'(blur)': 'onBlur()',
		'(keydown)': 'onKeydown($event)',
	},
})
export class NumberInputDirective implements ControlValueAccessor, OnDestroy
{

	private static readonly HINT_DURATION = 6000;

	public readonly integer = input(false, {transform: booleanAttribute});
	public readonly min = input(NaN, {transform: NumberInputDirective.optionalNumber});
	public readonly max = input(NaN, {transform: NumberInputDirective.optionalNumber});
	public readonly step = input(NaN, {transform: NumberInputDirective.optionalNumber});
	public readonly negativeHint = input<string | null>(null);
	public readonly precision = input<'amount' | 'clock' | 'machines' | null>(null);
	public readonly numberValue = input<number | null | undefined>(undefined);
	public readonly numberChange = output<number>();

	private readonly invalidSignal = signal(false);
	public readonly invalid: Signal<boolean> = this.invalidSignal.asReadonly();

	private value: number | null = null;
	private focused = false;
	private disabled = false;
	private onChange: (value: number | null) => void = () => {};
	private onTouched: () => void = () => {};
	private hint: HTMLElement | null = null;
	private hintTimer: ReturnType<typeof setTimeout> | null = null;

	public constructor(
		private readonly element: ElementRef<HTMLInputElement>,
		private readonly settings: SettingsManager,
		private readonly formatter: RateFormatter,
	)
	{
		effect(() => {
			const value = this.numberValue();
			if (value !== undefined) {
				untracked(() => this.writeValue(value));
			}
		});
		effect(() => {
			this.settings.numbers();
			this.precision();
			untracked(() => {
				if (!this.focused) {
					this.render();
				}
			});
		});
	}

	public static optionalNumber(value: unknown): number
	{
		return numberAttribute(value, NaN);
	}

	public writeValue(value: unknown): void
	{
		this.value = typeof value === 'number' && Number.isFinite(value)
			? value
			: typeof value === 'string' && value !== '' ? NumberText.parse(value, this.integer()) : null;
		if (this.value !== null && Number.isNaN(this.value)) {
			this.value = null;
		}
		if (this.focused && this.parseText() === this.value) {
			return;
		}
		this.invalidSignal.set(false);
		this.render();
	}

	public registerOnChange(fn: (value: number | null) => void): void
	{
		this.onChange = fn;
	}

	public registerOnTouched(fn: () => void): void
	{
		this.onTouched = fn;
	}

	public setDisabledState(disabled: boolean): void
	{
		this.disabled = disabled;
		this.element.nativeElement.disabled = disabled;
	}

	public onInput(): void
	{
		const parsed = this.parseText();
		this.invalidSignal.set(parsed !== null && Number.isNaN(parsed));
		if (this.invalidSignal()) {
			return;
		}
		if (parsed === null) {
			this.value = null;
			this.onChange(null);
			return;
		}
		this.value = this.clamp(parsed);
		this.onChange(this.value);
	}

	public onCommit(): void
	{
		if (this.numberValue() === undefined) {
			return;
		}
		const parsed = this.parseText();
		if (parsed === null || Number.isNaN(parsed)) {
			this.invalidSignal.set(false);
			this.render();
			return;
		}
		this.value = this.clamp(parsed);
		this.render();
		this.numberChange.emit(this.value);
	}

	public onFocus(): void
	{
		this.focused = true;
		if (this.precision() !== null) {
			this.render();
		}
	}

	public onBlur(): void
	{
		this.focused = false;
		this.invalidSignal.set(false);
		this.render();
		this.hideHint();
		this.onTouched();
	}

	public onKeydown(event: KeyboardEvent): void
	{
		if ((event.key !== 'ArrowUp' && event.key !== 'ArrowDown') || this.disabled || this.element.nativeElement.readOnly) {
			return;
		}
		event.preventDefault();
		const step = (Number.isFinite(this.step()) && this.step() > 0 ? this.step() : 1) * (event.shiftKey ? 10 : 1);
		const current = this.parseText();
		const base = current === null || Number.isNaN(current) ? 0 : current;
		this.value = this.clamp(base + (event.key === 'ArrowUp' ? step : -step));
		this.render();
		this.invalidSignal.set(false);
		this.onChange(this.value);
		if (this.numberValue() !== undefined) {
			this.numberChange.emit(this.value);
		}
	}

	public ngOnDestroy(): void
	{
		this.hideHint();
	}

	private parseText(): number | null
	{
		return NumberText.parse(this.element.nativeElement.value, this.integer());
	}

	private clamp(value: number): number
	{
		const min = this.min();
		const max = this.max();
		let result = value;
		if (Number.isFinite(min) && result < min) {
			if (min >= 0 && NumberText.isNegative(this.element.nativeElement.value)) {
				this.showHint();
			}
			result = min;
		}
		if (Number.isFinite(max) && result > max) {
			result = max;
		}
		return this.integer() ? Math.round(result) : result;
	}

	private render(): void
	{
		this.element.nativeElement.value = this.focused || this.precision() === null || this.value === null
			? NumberText.format(this.value, this.settings.numbers().decimalSeparator)
			: this.rounded(this.value);
	}

	private rounded(value: number): string
	{
		switch (this.precision()) {
			case 'clock':
				return this.formatter.clock(value);
			case 'machines':
				return this.formatter.machineCount(value);
			default:
				return this.formatter.amount(value);
		}
	}

	/** Plain DOM below the field: the directive sits on a bare input, so it has no template of its own to render into. */
	private showHint(): void
	{
		const text = this.negativeHint();
		if (text === null) {
			return;
		}
		if (this.hint === null) {
			this.hint = document.createElement('div');
			this.hint.className = 'number-input-hint';
			this.hint.setAttribute('role', 'status');
			document.body.appendChild(this.hint);
		}
		this.hint.textContent = text;
		const box = this.element.nativeElement.getBoundingClientRect();
		const width = Math.min(280, window.innerWidth - 16);
		this.hint.style.width = `${width}px`;
		this.hint.style.left = `${Math.max(8, Math.min(box.right - width, window.innerWidth - width - 8))}px`;
		this.hint.style.top = `${box.bottom + 4}px`;
		if (this.hintTimer !== null) {
			clearTimeout(this.hintTimer);
		}
		this.hintTimer = setTimeout(() => this.hideHint(), NumberInputDirective.HINT_DURATION);
	}

	private hideHint(): void
	{
		if (this.hintTimer !== null) {
			clearTimeout(this.hintTimer);
			this.hintTimer = null;
		}
		this.hint?.remove();
		this.hint = null;
	}

}
