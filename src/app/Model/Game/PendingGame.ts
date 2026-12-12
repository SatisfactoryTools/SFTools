import {GameSaveImport} from '@src/Model/Game/GameSaveImport';

export interface PendingGame
{
	readonly save: GameSaveImport;
	/** The version the save was read in: the game goes to the next version whose world matches it. */
	readonly fromVersionId: string;
}
