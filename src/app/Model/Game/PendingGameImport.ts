import {Injectable, Signal, signal} from '@angular/core';
import {GameSaveImport} from '@src/Model/Game/GameSaveImport';
import {PendingGame} from '@src/Model/Game/PendingGame';

/**
 * A save read in a version with another world, carried to the version that has its world: the map there loads it.
 * Kept in memory only: after a reload the player loads the save again.
 */
@Injectable({providedIn: 'root'})
export class PendingGameImport
{

	private readonly pendingSignal = signal<PendingGame | null>(null);
	public readonly pending: Signal<PendingGame | null> = this.pendingSignal.asReadonly();

	public carry(save: GameSaveImport, fromVersionId: string): void
	{
		this.pendingSignal.set({save, fromVersionId});
	}

	public clear(): void
	{
		this.pendingSignal.set(null);
	}

}
