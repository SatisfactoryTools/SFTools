import {SearchKeyList} from '@src/Model/Search/SearchKeyList';

/** The keys every search box shares: arrows move the highlighted result, Enter opens it. */
export class SearchKeyNavigation
{

	/**
	 * Returns true when Enter opened a result. With `results` given, the highlighted `.search-result` in it
	 * is scrolled into view after the list re-renders.
	 */
	public static handle(event: KeyboardEvent, list: SearchKeyList, results: ParentNode | null = null): boolean
	{
		switch (event.key) {
			case 'ArrowDown':
			case 'ArrowUp':
				event.preventDefault();
				list.moveActive(event.key === 'ArrowDown' ? 1 : -1);
				if (results !== null) {
					setTimeout(() => results.querySelectorAll('.search-result')[list.activeIndex()]?.scrollIntoView({block: 'nearest'}));
				}
				return false;
			case 'Enter':
				event.preventDefault();
				return list.openActive(event.ctrlKey || event.metaKey);
			default:
				return false;
		}
	}

}
