export interface InputItem
{
	readonly type: 'input';
	readonly depth: number;
	readonly mode: 'folder' | 'plan';
	readonly parentId: string | null;
}
