import {computed, Injectable, signal, WritableSignal} from '@angular/core';
import {MapPlanSettingsService} from '@src/Components/Map/MapPlanSettingsService';
import {AppStorage} from '@src/Model/Storage/AppStorage';

/**
 * Whether the plan tools at the bottom of the map are shown. Without a plan they wait behind one button;
 * a chosen plan opens them, and hiding them is remembered for that plan.
 */
@Injectable()
export class MapPlanDock
{

	private static readonly STORAGE_KEY = 'sftools.map.hiddenPlanTools';
	private static readonly MAX_REMEMBERED = 200;

	private readonly hiddenSignal: WritableSignal<string[]>;

	private readonly openWithoutTargetSignal = signal(false);

	private readonly targetKey = computed<string | null>(() => {
		const target = this.planSettings.target();
		if (target === null) {
			return null;
		}
		return target.plan !== null ? `plan:${target.plan.id}` : `folder:${target.folder!.id}`;
	});

	public readonly open = computed(() => {
		const key = this.targetKey();
		return key === null ? this.openWithoutTargetSignal() : !this.hiddenSignal().includes(key);
	});

	public constructor(
		private readonly planSettings: MapPlanSettingsService,
		private readonly storage: AppStorage,
	)
	{
		const stored = storage.getJson(MapPlanDock.STORAGE_KEY);
		this.hiddenSignal = signal(Array.isArray(stored) ? stored.filter((entry): entry is string => typeof entry === 'string') : []);
	}

	public show(): void
	{
		this.setOpen(true);
	}

	public hide(): void
	{
		this.setOpen(false);
	}

	private setOpen(open: boolean): void
	{
		// Clearing the plan from the open tools keeps the picker in view.
		this.openWithoutTargetSignal.set(open);
		const key = this.targetKey();
		if (key === null) {
			return;
		}
		const hidden = this.hiddenSignal().filter(entry => entry !== key);
		const next = open ? hidden : [...hidden, key].slice(-MapPlanDock.MAX_REMEMBERED);
		this.hiddenSignal.set(next);
		this.storage.setJson(MapPlanDock.STORAGE_KEY, next);
	}

}
