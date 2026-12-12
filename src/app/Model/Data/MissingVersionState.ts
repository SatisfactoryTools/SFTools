import {Injectable, Signal, signal} from '@angular/core';

/** The version slug in the address when no version has it, so the version page can say so instead of sending the user home. */
@Injectable({providedIn: 'root'})
export class MissingVersionState
{

	private readonly slugSignal = signal<string | null>(null);
	public readonly slug: Signal<string | null> = this.slugSignal.asReadonly();

	public set(slug: string | null): void
	{
		this.slugSignal.set(slug);
	}

}
