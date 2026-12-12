export interface TreeKeyAction
{
	readonly kind: 'focus' | 'extend' | 'expand' | 'collapse' | 'open' | 'toggle-select' | 'rename' | 'delete' | 'menu';
	readonly key: string;
}
