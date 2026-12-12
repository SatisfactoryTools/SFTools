import {Injectable} from '@angular/core';
import {Game} from '@src/Model/Game/Game';
import {GameManager} from '@src/Model/Game/GameManager';
import {GameSaveImport} from '@src/Model/Game/GameSaveImport';

/** Changes to the game never touch plan limits: they are plan settings, recounted only when the user asks for it. */
@Injectable({providedIn: 'root'})
export class GameEditor
{

	public constructor(private readonly games: GameManager)
	{
	}

	public importSave(save: GameSaveImport, into: Game | null, mode: 'update' | 'replace'): Game | null
	{
		return this.games.importSave(save, into, mode);
	}

	public setTaken(name: string, taken: boolean): void
	{
		this.games.setTaken(name, taken);
	}

	public select(id: string): void
	{
		this.games.select(id);
	}

	public remove(id: string): void
	{
		this.games.remove(id);
	}

}
