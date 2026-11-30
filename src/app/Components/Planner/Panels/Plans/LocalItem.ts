export interface LocalItem
{
	readonly kind: 'folder' | 'plan';
	readonly depth: number;
	readonly id: string;
	readonly name: string;
	readonly iconHash: string | null;
	readonly isSubplan: boolean;
	readonly hasChildren: boolean;
	readonly isOpen: boolean;
}
