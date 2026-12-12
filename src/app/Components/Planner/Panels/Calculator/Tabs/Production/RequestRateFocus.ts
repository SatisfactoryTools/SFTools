import {Injectable} from '@angular/core';

/** Asks the Goals tab to put the cursor in an item's rate field once it shows, so "how many?" is the next thing to answer. */
@Injectable({providedIn: 'root'})
export class RequestRateFocus
{

	private pending: string | null = null;

	public request(itemClassName: string): void
	{
		this.pending = itemClassName;
	}

	public take(): string | null
	{
		const itemClassName = this.pending;
		this.pending = null;
		return itemClassName;
	}

}
