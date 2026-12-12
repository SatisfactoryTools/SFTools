/** The height a panel's content wants, measured with the scroll box let loose for a moment. */
export class PanelContentHeight
{

	public static of(scroll: HTMLElement): number
	{
		const style = scroll.style;
		const previous = {flex: style.flex, height: style.height, overflow: style.overflowY};
		style.flex = 'none';
		style.height = 'auto';
		style.overflowY = 'visible';
		const height = scroll.getBoundingClientRect().height;
		style.flex = previous.flex;
		style.height = previous.height;
		style.overflowY = previous.overflow;
		return height;
	}

}
