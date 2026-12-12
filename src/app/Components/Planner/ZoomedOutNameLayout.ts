import {ZoomedOutLabel} from '@src/Components/Planner/ZoomedOutLabel';
import {ZoomedOutName} from '@src/Components/Planner/ZoomedOutName';

/** Estimated, like the rest of the graph's text sizing: x6's own textWrap ignores the font size it is given. */
export class ZoomedOutNameLayout
{

	private static readonly CHAR_WIDTH_EM = 0.64;
	// Measured on bold Lato: most names average 0.45-0.57 em per letter. Names keep the safer 0.64 they were sized with.
	private static readonly TYPICAL_CHAR_WIDTH_EM = 0.56;
	public static readonly LINE_HEIGHT_EM = 1.15;
	private static readonly MAX_LINES = 3;
	private static readonly COUNT_FONT_RATIO = 0.8;
	private static readonly COUNT_MIN_FONT_RATIO = 0.7;
	private static readonly COUNT_GAP_EM = 0.1;

	public layout(name: string, width: number, height: number, maxFontSize: number): ZoomedOutName
	{
		const words = name.split(/\s+/).filter(word => word !== '');
		let best: ZoomedOutName = {text: name, fontSize: 0};
		for (let lineCount = 1; lineCount <= Math.min(ZoomedOutNameLayout.MAX_LINES, words.length); lineCount++) {
			const lines = this.balancedLines(words, lineCount);
			const longest = Math.max(...lines.map(line => line.length));
			const fontSize = Math.min(
				maxFontSize,
				width / (longest * ZoomedOutNameLayout.CHAR_WIDTH_EM),
				height / (lineCount * ZoomedOutNameLayout.LINE_HEIGHT_EM),
			);
			if (fontSize > best.fontSize) {
				best = {text: lines.join('\n'), fontSize};
			}
		}
		return {text: best.text, fontSize: Math.floor(best.fontSize)};
	}

	/**
	 * With counts, the count line always gets its room: the name shrinks until it fits above a count line of
	 * COUNT_FONT_RATIO its size. The count takes the first form that fits (longest first), else the shortest one.
	 * The width and growHeight cap how far the label may be scaled up later.
	 */
	public label(name: string, counts: string[], width: number, height: number, maxFontSize: number, growHeight: number): ZoomedOutLabel
	{
		const forms = counts.filter(text => text !== '');
		const named = forms.length > 0 ? this.nameAboveCount(name, width, height, maxFontSize) : this.layout(name, width, height, maxFontSize);
		const lineHeight = ZoomedOutNameLayout.LINE_HEIGHT_EM;
		const nameLines = named.text.split('\n');
		const nameHeight = nameLines.length * named.fontSize * lineHeight;
		const nameWidth = Math.max(...nameLines.map(line => line.length)) * named.fontSize * ZoomedOutNameLayout.TYPICAL_CHAR_WIDTH_EM;
		const count = this.countLine(forms, named.fontSize, width, height - nameHeight - named.fontSize * ZoomedOutNameLayout.COUNT_GAP_EM);

		const gap = count === null ? 0 : named.fontSize * ZoomedOutNameLayout.COUNT_GAP_EM;
		const countHeight = count === null ? 0 : count.fontSize * lineHeight;
		const countWidth = count === null ? 0 : count.text.length * count.fontSize * ZoomedOutNameLayout.TYPICAL_CHAR_WIDTH_EM;
		const total = nameHeight + gap + countHeight;
		const blockWidth = Math.max(nameWidth, countWidth);
		const maxScale = total > 0 && blockWidth > 0 ? Math.max(1, Math.min(width / blockWidth, growHeight / total)) : 1;
		return {
			name: named,
			count,
			nameY: count === null ? 0 : -total / 2 + nameHeight / 2,
			countY: total / 2 - countHeight / 2,
			maxScale,
		};
	}

	/** The largest name size that still leaves a full-size count line under it. */
	private nameAboveCount(name: string, width: number, height: number, maxFontSize: number): ZoomedOutName
	{
		const reservePerPx = ZoomedOutNameLayout.COUNT_GAP_EM + ZoomedOutNameLayout.COUNT_FONT_RATIO * ZoomedOutNameLayout.LINE_HEIGHT_EM;
		for (let fontSize = Math.floor(maxFontSize); fontSize > 1; fontSize--) {
			const named = this.layout(name, width, height - fontSize * reservePerPx, fontSize);
			if (named.fontSize >= fontSize) {
				return named;
			}
		}
		return this.layout(name, width, height / 2, 1);
	}

	private countLine(counts: string[], nameFont: number, width: number, height: number): ZoomedOutName | null
	{
		const fontFor = (text: string, ratio: number): number =>
			Math.min(nameFont * ratio, height / ZoomedOutNameLayout.LINE_HEIGHT_EM, width / (text.length * ZoomedOutNameLayout.TYPICAL_CHAR_WIDTH_EM));
		const smallest = Math.ceil(nameFont * ZoomedOutNameLayout.COUNT_MIN_FONT_RATIO);
		for (const text of counts) {
			const fontSize = Math.floor(fontFor(text, ZoomedOutNameLayout.COUNT_FONT_RATIO));
			if (fontSize >= smallest) {
				return {text, fontSize};
			}
		}
		const shortest = counts[counts.length - 1];
		return shortest === undefined ? null : {text: shortest, fontSize: Math.max(1, Math.floor(fontFor(shortest, ZoomedOutNameLayout.COUNT_FONT_RATIO)))};
	}

	private balancedLines(words: string[], lineCount: number): string[]
	{
		if (lineCount === 1) {
			return [words.join(' ')];
		}
		let best: string[] = [];
		let bestLongest = Infinity;
		for (let split = 1; split <= words.length - lineCount + 1; split++) {
			const lines = [words.slice(0, split).join(' '), ...this.balancedLines(words.slice(split), lineCount - 1)];
			const longest = Math.max(...lines.map(line => line.length));
			if (longest < bestLongest) {
				best = lines;
				bestLongest = longest;
			}
		}
		return best;
	}

}
