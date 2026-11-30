export interface DragItem
{
	readonly type: 'plan' | 'folder';
	readonly id: string;
	readonly source: 'account' | 'local' | 'shared';
	readonly versionId?: string;
}
