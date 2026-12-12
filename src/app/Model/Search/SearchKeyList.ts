import {Signal} from '@angular/core';

export interface SearchKeyList
{
	readonly activeIndex: Signal<number>;

	moveActive(delta: number): void;

	/** True when there was a result to open. `fullPage` (Ctrl+Enter): a codex or help page itself, not the planner's panel. */
	openActive(fullPage?: boolean): boolean;
}
