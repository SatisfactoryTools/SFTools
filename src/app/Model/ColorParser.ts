export class ColorParser
{

	public static rgb(color: string): {r: number; g: number; b: number} | null
	{
		const trimmed = color.trim();
		const functional = /^rgba?\(\s*(\d+(?:\.\d+)?)\s*[,\s]\s*(\d+(?:\.\d+)?)\s*[,\s]\s*(\d+(?:\.\d+)?)\s*(?:[,/]\s*[\d.]+%?\s*)?\)$/i.exec(trimmed);
		if (functional) {
			return {r: Math.round(Number(functional[1])), g: Math.round(Number(functional[2])), b: Math.round(Number(functional[3]))};
		}
		const hex = trimmed.replace('#', '');
		const full = hex.length === 3 ? hex.split('').map(c => c + c).join('') : hex;
		if (!/^[0-9a-f]{6}$/i.test(full)) {
			return null;
		}
		const value = parseInt(full, 16);
		return {r: (value >> 16) & 255, g: (value >> 8) & 255, b: value & 255};
	}

	public static rgba(color: string, alpha: number): string
	{
		const rgb = ColorParser.rgb(color) ?? {r: 0, g: 0, b: 0};
		return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`;
	}

}
