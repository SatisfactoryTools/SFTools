export interface MoveDestination
{
	/** Null is the top level, outside every folder. */
	readonly folderId: string | null;
	readonly name: string;
	readonly depth: number;
	readonly allowed: boolean;
	readonly current: boolean;
}
