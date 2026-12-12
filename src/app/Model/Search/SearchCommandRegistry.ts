import {Injectable} from '@angular/core';
import {HotkeyRegistration} from '@src/Model/Hotkeys/HotkeyRegistration';
import {HotkeySearchCommands} from '@src/Model/Search/HotkeySearchCommands';
import {PageSearchCommands} from '@src/Model/Search/PageSearchCommands';
import {SearchCommand} from '@src/Model/Search/SearchCommand';
import {SearchCommandSource} from '@src/Model/Search/SearchCommandSource';
import {SettingSearchCommands} from '@src/Model/Search/SettingSearchCommands';

/** Pages, settings and actions for the search; a page adds its own actions (the planner's bulk resets) while it is open. */
@Injectable({providedIn: 'root'})
export class SearchCommandRegistry
{

	private readonly sources: SearchCommandSource[];

	public constructor(
		pages: PageSearchCommands,
		settings: SettingSearchCommands,
		hotkeys: HotkeySearchCommands,
	)
	{
		this.sources = [pages, hotkeys, settings];
	}

	public register(source: SearchCommandSource): HotkeyRegistration
	{
		this.sources.push(source);
		return {
			unregister: (): void => {
				const index = this.sources.indexOf(source);
				if (index >= 0) {
					this.sources.splice(index, 1);
				}
			},
		};
	}

	public commands(): SearchCommand[]
	{
		return this.sources.flatMap(source => source.searchCommands());
	}

}
