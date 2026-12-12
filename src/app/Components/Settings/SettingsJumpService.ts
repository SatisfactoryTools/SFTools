import {Injectable, signal} from '@angular/core';

/** A setting picked in the search: its row scrolls into view and flashes once the settings page shows it. */
@Injectable({providedIn: 'root'})
export class SettingsJumpService
{

	private readonly targetSignal = signal<string | null>(null);
	public readonly target = this.targetSignal.asReadonly();

	public static keyOf(category: string, field: string, key: string | null = null): string
	{
		return key === null ? `${category}.${field}` : `${category}.${field}.${key}`;
	}

	public request(target: string): void
	{
		this.targetSignal.set(target);
	}

	public clear(): void
	{
		this.targetSignal.set(null);
	}

	/** True when the target is this field or one of its keys (a single node colour inside nodeAccentColors). */
	public targets(category: string, field: string): boolean
	{
		const target = this.targetSignal();
		const base = SettingsJumpService.keyOf(category, field);
		return target !== null && (target === base || target.startsWith(base + '.'));
	}

}
