import {computed, Injectable, Signal, signal} from '@angular/core';
import {AppStorage} from '@src/Model/Storage/AppStorage';

/**
 * Picks between the docked panels and the full-screen sheets. Touch screens that are narrow or short get the sheets
 * (iPad portrait, phones in landscape); a mouse keeps the docks down to a phone-sized window.
 */
@Injectable({providedIn: 'root'})
export class PlannerLayoutModeService
{

	/** Per device, not an account setting: the same person may want docks on a tablet and sheets on a phone. */
	private static readonly STORAGE_KEY = 'sftools.planner.desktopLayout';

	private static readonly TOUCH_MAX_WIDTH = 900;
	private static readonly TOUCH_MAX_HEIGHT = 500;

	/** Below this even a mouse gets the sheets: the docks cannot fit a graph next to a panel. */
	private static readonly ALWAYS_SHEET_WIDTH = 600;

	private readonly coarseQuery = window.matchMedia('(pointer: coarse)');

	private readonly coarseSignal = signal(this.coarseQuery.matches);
	public readonly coarse: Signal<boolean> = this.coarseSignal.asReadonly();

	private readonly widthSignal = signal(window.innerWidth);
	private readonly heightSignal = signal(window.innerHeight);

	private readonly preferDesktopSignal = signal(false);
	public readonly preferDesktop: Signal<boolean> = this.preferDesktopSignal.asReadonly();

	private readonly plannerShownSignal = signal(false);

	private readonly siteMenuOpenSignal = signal(false);
	public readonly siteMenuOpen: Signal<boolean> = this.siteMenuOpenSignal.asReadonly();

	public readonly sheet: Signal<boolean> = computed(() => {
		const width = this.widthSignal();
		if (width < PlannerLayoutModeService.ALWAYS_SHEET_WIDTH) {
			return true;
		}
		return !this.preferDesktopSignal() && this.coarseSignal()
			&& (width < PlannerLayoutModeService.TOUCH_MAX_WIDTH || this.heightSignal() < PlannerLayoutModeService.TOUCH_MAX_HEIGHT);
	});

	/** In landscape a sheet takes the right half, so the graph stays in view next to it. */
	public readonly landscape: Signal<boolean> = computed(() => this.sheet() && this.widthSignal() > this.heightSignal());

	/** The planner's sheets have their own ≡ for the site menu, so the navbar's height goes to the graph. */
	public readonly navbarHidden: Signal<boolean> = computed(() => this.plannerShownSignal() && this.sheet());

	public constructor(private readonly storage: AppStorage)
	{
		this.preferDesktopSignal.set(storage.getItem(PlannerLayoutModeService.STORAGE_KEY) === '1');
		this.coarseQuery.addEventListener('change', event => this.coarseSignal.set(event.matches));
		window.addEventListener('resize', () => {
			this.widthSignal.set(window.innerWidth);
			this.heightSignal.set(window.innerHeight);
		});
	}

	public setPreferDesktop(preferDesktop: boolean): void
	{
		this.preferDesktopSignal.set(preferDesktop);
		if (preferDesktop) {
			this.storage.setItem(PlannerLayoutModeService.STORAGE_KEY, '1');
		} else {
			this.storage.removeItem(PlannerLayoutModeService.STORAGE_KEY);
		}
	}

	public setPlannerShown(shown: boolean): void
	{
		this.plannerShownSignal.set(shown);
		if (!shown) {
			this.siteMenuOpenSignal.set(false);
		}
	}

	public openSiteMenu(): void
	{
		this.siteMenuOpenSignal.set(true);
	}

	public closeSiteMenu(): void
	{
		this.siteMenuOpenSignal.set(false);
	}

}
