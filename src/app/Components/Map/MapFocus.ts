import {Injectable, signal} from '@angular/core';

/** Where the map is asked to zoom, and the spots it rings there. */
@Injectable()
export class MapFocus
{

	/** Too many rings would hide what they point at. */
	private static readonly MAX_HIGHLIGHTS = 40;

	private readonly focusSignal = signal<[number, number][] | null>(null);
	/** A new array each time, so the same place can be shown again. */
	public readonly focus = this.focusSignal.asReadonly();

	private readonly highlightSignal = signal<[number, number][]>([]);
	public readonly highlight = this.highlightSignal.asReadonly();

	public zoomTo(points: ReadonlyArray<readonly [number, number]>): void
	{
		this.focusSignal.set(points.map(([x, y]) => [x, y]));
	}

	/** Zooms to the points and rings them, when there are few enough to ring. */
	public zoomAndRing(points: ReadonlyArray<readonly [number, number]>): void
	{
		if (points.length > 0) {
			this.zoomTo(points);
		}
		this.highlightSignal.set(points.length <= MapFocus.MAX_HIGHLIGHTS ? points.map(([x, y]) => [x, y]) : []);
	}

	public clearHighlight(): void
	{
		this.highlightSignal.set([]);
	}

}
