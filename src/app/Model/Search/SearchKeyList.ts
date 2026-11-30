import {Signal} from '@angular/core';

export interface SearchKeyList
{
	readonly activeIndex: Signal<number>;

	moveActive(delta: number): void;

	/** True when there was a result to open. */
	openActive(): boolean;
}
