import {SearchCommand} from '@src/Model/Search/SearchCommand';

export interface SearchCommandSource
{

	searchCommands(): SearchCommand[];

}
