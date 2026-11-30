import {Cell} from '@antv/x6';

export class CellZOrder
{

	private readonly baseZIndexById = new Map<string, number>();
	private readonly pending = new Map<string, {cell: Cell; zIndex: number | null}>();
	private scheduled = false;

	/** isLive: whether the graph the cells belong to is still shown; a frame later it may have been replaced. */
	public constructor(
		private readonly isLive: () => boolean,
	)
	{
	}

	/** null restores the cell's own z-index. Deferred a frame: re-inserting the SVG element in mouseenter makes the browser replay leave/enter, flipping z-index forever. */
	public schedule(cell: Cell, zIndex: number | null): void
	{
		this.pending.set(cell.id, {cell, zIndex});
		if (this.scheduled) {
			return;
		}
		this.scheduled = true;
		requestAnimationFrame(() => {
			this.scheduled = false;
			const changes = [...this.pending.values()];
			this.pending.clear();
			if (!this.isLive()) {
				return;
			}
			changes.forEach(({cell: changed, zIndex: z}) => z === null ? this.restore(changed) : this.raise(changed, z));
		});
	}

	public reset(): void
	{
		this.baseZIndexById.clear();
		this.pending.clear();
	}

	private raise(cell: Cell, zIndex: number): void
	{
		if (!this.baseZIndexById.has(cell.id)) {
			this.baseZIndexById.set(cell.id, cell.getZIndex() ?? 0);
		}
		cell.setZIndex(zIndex);
	}

	private restore(cell: Cell): void
	{
		const base = this.baseZIndexById.get(cell.id);
		if (base !== undefined) {
			this.baseZIndexById.delete(cell.id);
			cell.setZIndex(base);
		}
	}

}
