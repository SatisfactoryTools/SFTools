export interface SharedTreeItem
{
	readonly kind: 'folder' | 'plan';
	readonly depth: number;
	readonly payloadId: string;
	/** Payload ids can repeat across shares of the same plan, so collapse state is keyed separately. */
	readonly key: string;
	readonly name: string;
	readonly iconHash: string | null;
	readonly isSubplan: boolean;
	readonly hasChildren: boolean;
	readonly isOpen: boolean;
}
