import {ChangeDetectionStrategy, Component, computed, ElementRef, OnDestroy, signal, Signal, untracked, ViewChild, ViewChildren, QueryList} from '@angular/core';
import {NgTemplateOutlet} from '@angular/common';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {BsDropdownModule} from 'ngx-bootstrap/dropdown';
import {TooltipModule} from 'ngx-bootstrap/tooltip';
import {PlannerBuildCostComponent} from '@src/Components/Planner/Panels/BuildCost/PlannerBuildCostComponent';
import {PlannerItemsComponent} from '@src/Components/Planner/Panels/Items/PlannerItemsComponent';
import {PlannerOverviewComponent} from '@src/Components/Planner/Panels/Overview/PlannerOverviewComponent';
import {PlannerPowerComponent} from '@src/Components/Planner/Panels/Power/PlannerPowerComponent';
import {ResultsTab} from '@src/Components/Planner/Panels/Results/ResultsTab';
import {ResultsTabDefinition} from '@src/Components/Planner/Panels/Results/ResultsTabDefinition';
import {ResultsTabDefinitions} from '@src/Components/Planner/Panels/Results/ResultsTabDefinitions';
import {ResultsTabStateService} from '@src/Components/Planner/Panels/Results/ResultsTabStateService';
import {TabStripWidth} from '@src/Components/Planner/Panel/TabStripWidth';
import {HotkeyService} from '@src/Model/Hotkeys/HotkeyService';

@Component({
	selector: 'planner-results',
	changeDetection: ChangeDetectionStrategy.Eager,
	templateUrl: './PlannerResultsComponent.html',
	imports: [FaIconComponent, TooltipModule, BsDropdownModule, NgTemplateOutlet, PlannerOverviewComponent, PlannerPowerComponent, PlannerItemsComponent, PlannerBuildCostComponent],
	styles: [`
		:host {
			display: block;
		}
		.results-tabs-wrap {
			position: relative;
			padding: 8px 8px 0;
		}
		.results-tabs {
			flex-wrap: nowrap;
		}
		.tab-measure {
			position: absolute;
			top: -9999px;
			left: 0;
			width: max-content;
			visibility: hidden;
			pointer-events: none;
		}
	`],
})
export class PlannerResultsComponent implements OnDestroy
{

	public readonly tabs: readonly ResultsTabDefinition[] = ResultsTabDefinitions.ALL;

	public readonly activeDefinition: Signal<ResultsTabDefinition> = computed(() =>
		this.tabs.find(tab => tab.id === this.tabState.activeTab()) ?? this.tabs[0]);

	private readonly menuModeSignal = signal(false);
	public readonly menuMode = this.menuModeSignal.asReadonly();

	private resizeObserver: ResizeObserver | null = null;
	private wrapElement: HTMLElement | null = null;
	private measureElements: HTMLElement[] = [];
	private readonly stripWidth = new TabStripWidth();

	public constructor(
		public readonly tabState: ResultsTabStateService,
		private readonly hotkeys: HotkeyService,
	)
	{
	}

	@ViewChild('tabsWrap')
	private set tabsWrap(element: ElementRef<HTMLElement> | undefined)
	{
		this.wrapElement = element?.nativeElement ?? null;
		this.observe();
	}

	@ViewChildren('measureWrap')
	private set measures(elements: QueryList<ElementRef<HTMLElement>>)
	{
		this.measureElements = elements.map(element => element.nativeElement);
		this.observe();
	}

	public ngOnDestroy(): void
	{
		this.resizeObserver?.disconnect();
	}

	public setTab(tab: ResultsTab): void
	{
		this.tabState.setActiveTab(tab);
	}

	public tooltipOf(tab: ResultsTabDefinition): string
	{
		return tab.label + this.hotkeys.suffix(tab.hotkey ?? undefined);
	}

	private observe(): void
	{
		this.resizeObserver?.disconnect();
		this.resizeObserver = null;
		if (this.wrapElement === null || this.measureElements.length !== 2 || typeof ResizeObserver === 'undefined') {
			return;
		}
		// Firefox has fired this while a computed was mid-evaluation, where the signal write throws NG0600.
		this.resizeObserver = new ResizeObserver(() => untracked(() => this.updateMode()));
		this.resizeObserver.observe(this.wrapElement);
		this.measureElements.forEach(element => this.resizeObserver?.observe(element));
		this.updateMode();
	}

	private updateMode(): void
	{
		const wrap = this.wrapElement;
		const [plain, active] = this.measureElements.map(element => element.querySelector('ul'));
		if (wrap === null || !plain || !active) {
			return;
		}
		const style = getComputedStyle(wrap);
		const available = wrap.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) - 2;
		this.menuModeSignal.set(this.stripWidth.widest(plain, active) > available);
	}

}
