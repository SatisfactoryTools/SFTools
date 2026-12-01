export class TabStripWidth
{

	/**
	 * Width the strip needs with its widest tab open, so it switches mode at one width whichever tab is open.
	 * `plain` is the strip with no tab open. Each child of `active` is one tab drawn open, standing in for the
	 * `plain` child named by its `data-slot` (by default the one at the same position), so several tabs can
	 * share one slot, like the tabs under More sharing the More button.
	 */
	public widest(plain: HTMLElement, active: HTMLElement): number
	{
		const plainTabs = Array.from(plain.children);
		const growth = Array.from(active.children).map((tab, index) => {
			const slot = tab instanceof HTMLElement && tab.dataset['slot'] !== undefined ? Number(tab.dataset['slot']) : index;
			const plainTab = plainTabs[slot];
			return plainTab ? tab.getBoundingClientRect().width - plainTab.getBoundingClientRect().width : 0;
		});
		return plain.scrollWidth + Math.max(0, ...growth);
	}

}
