/** Read structurally: stored graphs may be raw JSON or revived nodes. */
export interface RawGraphNode
{
	readonly id: string;
	readonly type?: string;
	readonly amount?: number;
	readonly itemClassName?: string;
	readonly item?: {className?: string};
	readonly subplanId?: string;
	readonly buildCount?: number;
	readonly idle?: boolean;
	readonly locked?: boolean;
	readonly x?: number;
	readonly y?: number;
	readonly groups?: readonly {machines?: number; sloops?: number}[];
}
