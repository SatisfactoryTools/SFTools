import {TabArrangement} from '@src/Components/Planner/Panel/TabArrangement';

export class TabOverflowMeasurer
{

	public fit(barWidth: number, tabWidths: number[], overflowButtonWidth: number): number
	{
		if (this.countFitting(barWidth, tabWidths) >= tabWidths.length) {
			return tabWidths.length;
		}
		return Math.max(1, this.countFitting(barWidth - overflowButtonWidth, tabWidths));
	}

	/**
	 * The active tab is drawn first only while it would otherwise land in the overflow menu, so the stored order is
	 * never changed and comes back as soon as the bar is wide enough again.
	 */
	public arrange(barWidth: number, tabWidths: number[], overflowButtonWidth: number, activeIndex: number): TabArrangement
	{
		const natural = tabWidths.map((_, index) => index);
		const count = this.fit(barWidth, tabWidths, overflowButtonWidth);
		if (activeIndex < 0 || activeIndex < count) {
			return {order: natural, count};
		}
		const order = [activeIndex, ...natural.filter(index => index !== activeIndex)];
		return {order, count: this.fit(barWidth, order.map(index => tabWidths[index]), overflowButtonWidth)};
	}

	private countFitting(width: number, tabWidths: number[]): number
	{
		let total = 0;
		let count = 0;
		for (const tabWidth of tabWidths) {
			if (total + tabWidth > width) break;
			total += tabWidth;
			count++;
		}
		return count;
	}

}
