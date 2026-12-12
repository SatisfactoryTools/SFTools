import {DecimalSeparator} from '@src/Model/Settings/DecimalSeparator';

export class NumberText
{

	public static parse(text: string, integer: boolean): number | null
	{
		let value = text.replace(/\s+/g, '').replace(/(m³|m3)?\/min\.?$/i, '').replace(/%$/, '').replace(/^−/, '-');
		if (value === '') {
			return null;
		}
		let sign = 1;
		if (value.startsWith('-') || value.startsWith('+')) {
			sign = value.startsWith('-') ? -1 : 1;
			value = value.slice(1);
		}
		value = NumberText.normaliseSeparators(value);
		if (!/^(\d+\.?\d*|\.\d+)$/.test(value)) {
			return NaN;
		}
		const parsed = sign * parseFloat(value);
		return integer ? Math.round(parsed) : parsed;
	}

	public static isNegative(text: string): boolean
	{
		return /^\s*[-−]/.test(text);
	}

	public static format(value: number | null, separator: DecimalSeparator): string
	{
		if (value === null || !Number.isFinite(value)) {
			return '';
		}
		let text = Number.isInteger(value) ? String(value) : String(parseFloat(value.toPrecision(12)));
		if (text.includes('e')) {
			text = value.toFixed(12).replace(/\.?0+$/, '');
		}
		return separator === 'comma' ? text.replace('.', ',') : text;
	}

	/** "1.234,5" and "1,234.5" both work: the last separator is the decimal one when both kinds appear, and a separator repeated several times can only be grouping. */
	private static normaliseSeparators(value: string): string
	{
		const commas = value.split(',').length - 1;
		const dots = value.split('.').length - 1;
		if (commas > 0 && dots > 0) {
			const decimal = value.lastIndexOf(',') > value.lastIndexOf('.') ? ',' : '.';
			const grouping = decimal === ',' ? '.' : ',';
			return value.split(grouping).join('').replace(decimal, '.');
		}
		if (commas > 1 || dots > 1) {
			return value.replace(/[.,]/g, '');
		}
		return value.replace(',', '.');
	}

}
