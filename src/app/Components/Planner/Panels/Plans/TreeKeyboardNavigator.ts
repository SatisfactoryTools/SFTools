import {TreeKeyAction} from '@src/Components/Planner/Panels/Plans/TreeKeyAction';
import {TreeNavRow} from '@src/Components/Planner/Panels/Plans/TreeNavRow';

/** The ARIA tree keys for one list of visible rows; the caller carries out what comes back. */
export class TreeKeyboardNavigator
{

	public static actionFor(event: KeyboardEvent, rows: readonly TreeNavRow[], currentKey: string): TreeKeyAction | null
	{
		const index = rows.findIndex(row => row.key === currentKey);
		if (index < 0 || event.altKey) {
			return null;
		}
		const row = rows[index];
		const ctrl = event.ctrlKey || event.metaKey;
		const move = (to: number): TreeKeyAction | null => {
			const target = rows[Math.max(0, Math.min(rows.length - 1, to))];
			return target === undefined ? null : {kind: event.shiftKey ? 'extend' : 'focus', key: target.key};
		};
		switch (event.key) {
			case 'ArrowDown':
				return move(index + 1);
			case 'ArrowUp':
				return move(index - 1);
			case 'Home':
				return move(0);
			case 'End':
				return move(rows.length - 1);
			case 'ArrowRight':
				if (row.expandable && !row.expanded) {
					return {kind: 'expand', key: row.key};
				}
				return row.expanded && rows[index + 1]?.level === row.level + 1 ? {kind: 'focus', key: rows[index + 1].key} : null;
			case 'ArrowLeft': {
				if (row.expandable && row.expanded) {
					return {kind: 'collapse', key: row.key};
				}
				for (let i = index - 1; i >= 0; i--) {
					if (rows[i].level < row.level) {
						return {kind: 'focus', key: rows[i].key};
					}
				}
				return null;
			}
			case 'Enter':
				return {kind: 'open', key: row.key};
			case ' ':
				return {kind: ctrl ? 'toggle-select' : 'open', key: row.key};
			case 'F2':
				return ctrl || event.shiftKey ? null : {kind: 'rename', key: row.key};
			case 'Delete':
				return {kind: 'delete', key: row.key};
			case 'F10':
				return event.shiftKey ? {kind: 'menu', key: row.key} : null;
			case 'ContextMenu':
				return {kind: 'menu', key: row.key};
			default:
				return null;
		}
	}

}
