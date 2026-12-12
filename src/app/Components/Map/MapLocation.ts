import {computed, Injectable, OnDestroy, signal, Signal} from '@angular/core';
import {toSignal} from '@angular/core/rxjs-interop';
import {ActivatedRoute, Params, Router} from '@angular/router';
import {Subject, Subscription} from 'rxjs';
import {debounceTime, map} from 'rxjs/operators';
import {MapLocationParams} from '@src/Components/Map/MapLocationParams';
import {MapLayerId} from '@src/Model/Map/MapLayerId';
import {MapLayerCodec} from '@src/Model/Map/MapLayerCodec';
import {MapLayerState} from '@src/Model/Map/MapLayerState';
import {MapView} from '@src/Model/Map/MapView';
import {MapLayerMemory} from '@src/Components/Map/MapLayerMemory';

@Injectable()
export abstract class MapLocation implements OnDestroy
{

	private static readonly WRITE_DELAY_MS = 400;

	private static readonly MEMORY_PREFIX = 'sftools.map.layers.';

	public readonly view: Signal<MapView | null>;
	public readonly layers: Signal<MapLayerState>;

	private readonly codec = new MapLayerCodec();
	private readonly writes = new Subject<MapView>();
	private readonly subscription: Subscription;

	/** The layers last picked in this version: used when the URL has none. */
	private readonly rememberedSignal = signal<string | null>(null);

	/**
	 * `memory` is the storage and version the last layers are remembered for, null where the URL alone decides
	 * (topic pages have layers of their own).
	 */
	protected constructor(
		private readonly router: Router,
		private readonly route: ActivatedRoute,
		public readonly params: MapLocationParams,
		private readonly defaultLayers: MapLayerState = MapLayerState.default(),
		private readonly memory: MapLayerMemory | null = null,
	)
	{
		this.view = toSignal(
			route.queryParamMap.pipe(map(query => MapView.parse(query.get(params.view)))),
			{initialValue: MapView.parse(route.snapshot.queryParamMap.get(params.view)), equal: (a, b) => a === b || (a !== null && a.equals(b))},
		);
		this.rememberedSignal.set(memory === null ? null : memory.storage.getItem(MapLocation.MEMORY_PREFIX + memory.versionId));
		const param = toSignal(route.queryParamMap.pipe(map(query => query.get(params.layers))), {initialValue: route.snapshot.queryParamMap.get(params.layers)});
		this.layers = computed(
			() => this.codec.decode(param() ?? this.rememberedSignal(), defaultLayers),
			// Every view write emits new query params; the markers must not rebuild for those.
			{equal: (a, b) => a.equals(b)},
		);
		// Panning ends many times a second while dragging; the URL only needs where it settled.
		this.subscription = this.writes.pipe(debounceTime(MapLocation.WRITE_DELAY_MS)).subscribe(view => {
			if (view.equals(MapView.parse(this.route.snapshot.queryParamMap.get(this.params.view)))) {
				return;
			}
			this.write({[this.params.view]: view.toString()});
		});
	}

	public setView(view: MapView): void
	{
		this.writes.next(view);
	}

	/** `remember` false for a passing filter (a search pick): the next visit starts from the layers picked by hand. */
	public setLayers(state: MapLayerState, remember: boolean = true): void
	{
		const code = this.codec.encode(state, this.defaultLayers);
		if (remember && this.memory !== null) {
			const key = MapLocation.MEMORY_PREFIX + this.memory.versionId;
			if (code === null) {
				this.memory.storage.removeItem(key);
			} else {
				this.memory.storage.setItem(key, code);
			}
			this.rememberedSignal.set(code);
		}
		this.write({[this.params.layers]: code});
	}

	/** Turns the layers on, leaving the URL alone when they already are. */
	public showLayers(ids: ReadonlyArray<MapLayerId>): void
	{
		let state = this.layers();
		for (const id of ids) {
			state = state.withLayer(id, true);
		}
		if (!state.equals(this.layers())) {
			this.setLayers(state);
		}
	}

	public queryParams(target: MapLocationParams): Params
	{
		return {
			[target.view]: this.view()?.toString() ?? null,
			[target.layers]: this.codec.encode(this.layers()),
		};
	}

	// A write still waiting when the map closes would navigate back to the page it was on.
	public ngOnDestroy(): void
	{
		this.subscription.unsubscribe();
	}

	private write(queryParams: Params): void
	{
		void this.router.navigate([], {
			relativeTo: this.route,
			queryParams,
			queryParamsHandling: 'merge',
			replaceUrl: true,
		});
	}

}
