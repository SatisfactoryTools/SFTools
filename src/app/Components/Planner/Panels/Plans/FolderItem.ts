export interface FolderItem
{
	readonly type: 'folder';
	readonly depth: number;
	readonly id: string;
	readonly name: string;
	readonly isOpen: boolean;
	readonly isEditing: boolean;
	readonly fixedSummary: string | null;
}
