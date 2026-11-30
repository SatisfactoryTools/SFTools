import {Injectable, Signal, WritableSignal, signal} from '@angular/core';
import {DesktopPreferences} from '@src/Model/Desktop/DesktopPreferences';
import {AppStorage} from '@src/Model/Storage/AppStorage';

@Injectable({providedIn: 'root'})
export class DesktopPreferencesService
{

	private static readonly STORAGE_KEY = 'sftools.desktop.preferences';
	private static readonly DEFAULTS: DesktopPreferences = {openLinks: true, checkForUpdates: true};

	private readonly preferencesSignal: WritableSignal<DesktopPreferences>;
	public readonly preferences: Signal<DesktopPreferences>;

	public constructor(private readonly storage: AppStorage)
	{
		this.preferencesSignal = signal(this.load());
		this.preferences = this.preferencesSignal.asReadonly();
	}

	public update(patch: Partial<DesktopPreferences>): void
	{
		const preferences = {...this.preferencesSignal(), ...patch};
		this.preferencesSignal.set(preferences);
		this.storage.setJson(DesktopPreferencesService.STORAGE_KEY, preferences);
	}

	private load(): DesktopPreferences
	{
		return {...DesktopPreferencesService.DEFAULTS, ...(this.storage.getJson(DesktopPreferencesService.STORAGE_KEY) ?? {}) as Partial<DesktopPreferences>};
	}

}
