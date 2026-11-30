export interface EditState
{
	readonly mode: 'new-folder' | 'new-plan' | 'rename-folder' | 'rename-plan';
	readonly targetId: string | null;
	readonly parentId: string | null;
}
