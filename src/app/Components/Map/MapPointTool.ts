import {computed, signal} from '@angular/core';
import {HotkeyRegistration} from '@src/Model/Hotkeys/HotkeyRegistration';
import {HotkeyService} from '@src/Model/Hotkeys/HotkeyService';

/**
 * Places points on the map one click at a time, for measuring and for drawing an area.
 * Finished points can stay on the map (a measured line) until the tool is stopped.
 */
export class MapPointTool
{

	private readonly pointsSignal = signal<[number, number][] | null>(null);
	/** World X/Y points; null when the tool is off. */
	public readonly points = this.pointsSignal.asReadonly();

	private readonly editingSignal = signal(false);
	/** Clicks on the map add points. */
	public readonly editing = this.editingSignal.asReadonly();

	public readonly count = computed(() => this.pointsSignal()?.length ?? 0);

	public readonly complete = computed(() => this.count() >= this.minPoints);

	// Typing a hotkey letter would act on the plan while the map takes the keys for its points.
	private hotkeyBlock: HotkeyRegistration | null = null;

	public constructor(
		private readonly hotkeys: HotkeyService,
		public readonly minPoints: number,
	)
	{
	}

	public start(): void
	{
		this.pointsSignal.set([]);
		this.editingSignal.set(true);
		this.hotkeyBlock ??= this.hotkeys.block();
	}

	public add(point: [number, number]): void
	{
		if (this.editingSignal()) {
			this.pointsSignal.update(points => [...points ?? [], point]);
		}
	}

	public undo(): void
	{
		this.pointsSignal.update(points => points === null ? null : points.slice(0, -1));
	}

	/** Stops taking points and returns them, or null (changing nothing) while there are too few. */
	public finish(): [number, number][] | null
	{
		const points = this.pointsSignal();
		if (points === null || points.length < this.minPoints) {
			return null;
		}
		this.editingSignal.set(false);
		this.release();
		return points;
	}

	public stop(): void
	{
		this.pointsSignal.set(null);
		this.editingSignal.set(false);
		this.release();
	}

	/** Escape cancels, Enter finishes and Backspace takes the last point back; false for any other key. */
	public handleKey(key: string, finish: () => void): boolean
	{
		if (key === 'Escape') {
			this.stop();
		} else if (key === 'Enter') {
			finish();
		} else if (key === 'Backspace') {
			this.undo();
		} else {
			return false;
		}
		return true;
	}

	private release(): void
	{
		this.hotkeyBlock?.unregister();
		this.hotkeyBlock = null;
	}

}
