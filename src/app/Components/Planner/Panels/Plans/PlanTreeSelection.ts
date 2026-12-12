import {Injectable, Signal, computed, signal} from '@angular/core';
import {PlanTreeEntry} from '@src/Components/Planner/Panels/Plans/PlanTreeEntry';
import {PlanManager} from '@src/Model/Planner/PlanManager';

/** Rows picked with Ctrl/Shift for a bulk move or delete. Empty while only the open plan or folder counts as selected. */
@Injectable()
export class PlanTreeSelection
{

	private readonly entriesSignal = signal<readonly PlanTreeEntry[]>([]);

	/** Rows deleted meanwhile drop out by themselves. */
	public readonly entries: Signal<readonly PlanTreeEntry[]> = computed(() => {
		const plans = new Set(this.planManager.plans().map(plan => plan.id));
		const folders = new Set(this.planManager.folders().map(folder => folder.id));
		return this.entriesSignal().filter(entry => entry.type === 'plan' ? plans.has(entry.id) : folders.has(entry.id));
	});

	public readonly count: Signal<number> = computed(() => this.entries().length);

	private readonly ids: Signal<ReadonlySet<string>> = computed(() => new Set(this.entries().map(entry => entry.id)));

	private anchorId: string | null = null;

	public constructor(private readonly planManager: PlanManager)
	{
	}

	public has(id: string): boolean
	{
		return this.ids().has(id);
	}

	public clear(anchor: string | null = null): void
	{
		this.entriesSignal.set([]);
		this.anchorId = anchor;
	}

	/** The first Ctrl+click keeps the open row selected too, like a file manager. */
	public toggle(entry: PlanTreeEntry, current: PlanTreeEntry | null): void
	{
		let entries = [...this.entries()];
		if (entries.length === 0 && current !== null && current.id !== entry.id) {
			entries = [current];
		}
		entries = entries.some(e => e.id === entry.id) ? entries.filter(e => e.id !== entry.id) : [...entries, entry];
		this.entriesSignal.set(entries);
		this.anchorId = entry.id;
	}

	/** From the last clicked row (or the open one) to this one, in the order shown. */
	public extendTo(entry: PlanTreeEntry, rows: readonly PlanTreeEntry[], current: PlanTreeEntry | null): void
	{
		const anchorId = this.anchorId !== null && rows.some(row => row.id === this.anchorId) ? this.anchorId : current?.id ?? entry.id;
		const from = rows.findIndex(row => row.id === anchorId);
		const to = rows.findIndex(row => row.id === entry.id);
		if (from < 0 || to < 0) {
			this.toggle(entry, current);
			return;
		}
		this.entriesSignal.set(rows.slice(Math.min(from, to), Math.max(from, to) + 1));
		this.anchorId = anchorId;
	}

}
