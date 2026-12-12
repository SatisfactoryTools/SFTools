import {AfterViewChecked, AfterViewInit, Component, ElementRef, HostBinding, Input, OnDestroy, ViewChild, ChangeDetectionStrategy, signal, untracked} from '@angular/core';
import {NgComponentOutlet} from '@angular/common';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {BsDropdownModule} from 'ngx-bootstrap/dropdown';
import {faAnglesRight, faDownLeftAndUpRightToCenter, faUpRightAndDownLeftFromCenter, faXmark} from '@fortawesome/free-solid-svg-icons';
import {AppTooltipDirective} from '@src/Components/Common/AppTooltipDirective';
import {FloatingGroup} from '@src/Components/Planner/Panel/FloatingGroup';
import {HelpButtonComponent} from '@src/Components/Help/HelpButtonComponent';
import {PanelDefinition} from '@src/Components/Planner/Panel/PanelDefinition';
import {PanelLayoutService} from '@src/Components/Planner/Panel/PanelLayoutService';
import {TabArrangement} from '@src/Components/Planner/Panel/TabArrangement';
import {TabOverflowMeasurer} from '@src/Components/Planner/Panel/TabOverflowMeasurer';
import {PanelContentHeight} from '@src/Components/Planner/Panel/PanelContentHeight';

@Component({
	selector: 'planner-floating-window',
	templateUrl: './PlannerFloatingWindowComponent.html',
	imports: [NgComponentOutlet, FaIconComponent, BsDropdownModule, AppTooltipDirective, HelpButtonComponent],
	changeDetection: ChangeDetectionStrategy.Eager,
	styles: [`
		:host {
			position: relative;
			display: flex;
			flex-direction: column;
			width: 100%;
			height: 100%;
			background: #213040;
			border: 1px solid #2c3f50;
			overflow: hidden;
			box-shadow: 0 12px 30px rgba(0,0,0,0.5);
		}
		.fw-tabbar {
			display: flex;
			align-items: stretch;
			height: 36px;
			flex: none;
			background: #1b2834;
			border-bottom: 1px solid #34475a;
			user-select: none;
			cursor: move;
			/* Drag handle - the browser must not take the touch for a pan. */
			touch-action: none;
		}
		.fw-tabs {
			display: flex;
			align-items: stretch;
			min-width: 0;
			overflow: hidden;
		}
		.tab {
			display: flex;
			align-items: center;
			/* Shrinkable: the one tab that is always kept may be wider than the strip, and then its label truncates rather than its close button being cut off. */
			flex: 0 1 auto;
			min-width: 0;
			gap: 5px;
			padding: 0 7px 0 12px;
			border-right: 1px solid #263646;
			color: var(--sf-muted);
			font-size: 1rem;
			cursor: grab;
			white-space: nowrap;
			touch-action: none;
		}
		.tab:active { cursor: grabbing; }
		.tab:hover { background: rgba(255,255,255,0.05); color: #d5dde6; }
		.tab.active {
			background: #213040;
			color: #fff;
			box-shadow: inset 0 2px 0 rgba(var(--bs-primary-rgb), 0.7);
		}
		.tab-icon { font-size: 14px; opacity: 0.75; flex: none; }
		.tab-label { overflow: hidden; text-overflow: ellipsis; min-width: 0; }
		.tab-close {
			width: 18px;
			height: 18px;
			display: flex;
			align-items: center;
			justify-content: center;
			border: none;
			background: transparent;
			color: #566879;
			font-size: 14px;
			line-height: 1;
			cursor: pointer;
			flex: none;
		}
		.tab:hover .tab-close, .tab.active .tab-close { color: var(--sf-muted); }
		.tab-close:hover { background: rgba(255,255,255,0.12); color: #fff; }
		.fw-grab { flex: 1; }
		.fw-scroll { flex: 1; overflow-y: auto; overflow-x: hidden; container-type: inline-size; container-name: panel; }
		.tab-help {
			display: flex;
			align-items: center;
			flex: none;
			padding: 0 0.4rem;
		}
		.tab-overflow { display: flex; flex: none; }
		.tab-more {
			width: 30px;
			display: flex;
			align-items: center;
			justify-content: center;
			border: none;
			border-left: 1px solid #263646;
			background: transparent;
			color: var(--sf-muted);
			font-size: 12px;
			cursor: pointer;
		}
		.tab-more:hover { background: rgba(255,255,255,0.05); color: #d5dde6; }
		.tab-more.active { color: #fff; box-shadow: inset 0 2px 0 rgba(var(--bs-primary-rgb), 0.7); }
		.tab-measure .tab { flex: none; }
		.tab-measure {
			position: absolute;
			top: -9999px;
			left: 0;
			height: 36px;
			flex: none;
			overflow: visible;
			visibility: hidden;
			pointer-events: none;
		}
		.tab-maximize {
			width: 30px;
			flex: none;
			display: flex;
			align-items: center;
			justify-content: center;
			border: none;
			background: transparent;
			color: var(--sf-muted);
			font-size: 12px;
			cursor: pointer;
		}
		.tab-maximize:hover { background: rgba(255,255,255,0.05); color: #d5dde6; }
		:host(.maximized) .fw-resize-e, :host(.maximized) .fw-resize-s, :host(.maximized) .fw-resize-se { display: none; }
		.fw-resize-e {
			position: absolute;
			top: 36px; right: 0; bottom: 10px;
			width: 6px;
			cursor: ew-resize;
			z-index: 2;
			touch-action: none;
		}
		.fw-resize-s {
			position: absolute;
			left: 0; right: 10px; bottom: 0;
			height: 6px;
			cursor: ns-resize;
			z-index: 2;
			touch-action: none;
		}
		.fw-resize-se {
			position: absolute;
			right: 0; bottom: 0;
			width: 14px; height: 14px;
			cursor: nwse-resize;
			z-index: 2;
			touch-action: none;
		}
	`],
})
export class PlannerFloatingWindowComponent implements AfterViewInit, AfterViewChecked, OnDestroy
{

	private static readonly OVERFLOW_BUTTON_WIDTH = 30;

	@Input() public group!: FloatingGroup;

	public readonly faAnglesRight = faAnglesRight;
	public readonly faXmark = faXmark;
	public readonly faMaximize = faUpRightAndDownLeftFromCenter;
	public readonly faRestore = faDownLeftAndUpRightToCenter;

	@ViewChild('tabbarEl') private tabbarRef?: ElementRef<HTMLElement>;
	@ViewChild('measureEl') private measureRef?: ElementRef<HTMLElement>;
	@ViewChild('helpEl', {read: ElementRef}) private helpRef?: ElementRef<HTMLElement>;
	@ViewChild('maximizeEl') private maximizeRef?: ElementRef<HTMLElement>;
	@ViewChild('scrollEl') private scrollRef?: ElementRef<HTMLElement>;

	private readonly measurer = new TabOverflowMeasurer();
	private resizeObserver: ResizeObserver | null = null;

	private readonly measuredSignal = signal<{widths: number[]; available: number}>({widths: [], available: Infinity});

	public constructor(public readonly layout: PanelLayoutService)
	{
	}

	public ngAfterViewInit(): void
	{
		if (this.tabbarRef) {
			// Firefox has fired this while a computed was mid-evaluation, where the signal write throws NG0600.
			this.resizeObserver = new ResizeObserver(() => untracked(() => this.recomputeTabOverflow()));
			this.resizeObserver.observe(this.tabbarRef.nativeElement);
		}
		this.recomputeTabOverflow();
	}

	public ngAfterViewChecked(): void
	{
		this.recomputeTabOverflow();
	}

	public ngOnDestroy(): void
	{
		this.resizeObserver?.disconnect();
	}

	public get tabs(): PanelDefinition[]
	{
		return this.layout.panelsInGroup(this.group);
	}

	public get activePanel(): PanelDefinition | null
	{
		return this.tabs.find(t => t.id === this.group.activeTabId) ?? null;
	}

	public get visibleTabs(): PanelDefinition[]
	{
		const arrangement = this.arrangement;
		return arrangement.order.slice(0, arrangement.count).map(index => this.tabs[index]);
	}

	public get overflowTabs(): PanelDefinition[]
	{
		const arrangement = this.arrangement;
		return arrangement.order.slice(arrangement.count).map(index => this.tabs[index]);
	}

	private get arrangement(): TabArrangement
	{
		const tabs = this.tabs;
		const measured = this.measuredSignal();
		// Tabs changed since the last measurement: show them all until the next one.
		if (measured.widths.length !== tabs.length) {
			return {order: tabs.map((_, index) => index), count: tabs.length};
		}
		const activeId = this.activePanel?.id;
		return this.measurer.arrange(measured.available, measured.widths, PlannerFloatingWindowComponent.OVERFLOW_BUTTON_WIDTH, tabs.findIndex(tab => tab.id === activeId));
	}

	public get overflowHasActive(): boolean
	{
		return this.overflowTabs.some(tab => tab.id === this.group.activeTabId);
	}

	/** The bar draws the active tab first while it would not fit, so picking one needs no reordering. */
	public selectOverflowTab(panelId: string): void
	{
		this.layout.selectFloatingTab(this.group.id, panelId);
	}

	private recomputeTabOverflow(): void
	{
		const bar = this.tabbarRef?.nativeElement;
		const measure = this.measureRef?.nativeElement;
		if (!bar || !measure) return;
		const widths = Array.from(measure.children).map(child => child.getBoundingClientRect().width);
		// The help button takes a fixed slice of the bar, so only the rest is for tabs.
		const available = bar.clientWidth - (this.helpRef?.nativeElement.offsetWidth ?? 0) - (this.maximizeRef?.nativeElement.offsetWidth ?? 0);
		const previous = this.measuredSignal();
		if (previous.available !== available || previous.widths.length !== widths.length || previous.widths.some((width, index) => width !== widths[index])) {
			this.measuredSignal.set({widths, available});
		}
	}

	@HostBinding('class.maximized')
	public get maximized(): boolean
	{
		return this.layout.isMaximizedGroup(this.group.id);
	}

	public toggleMaximized(): void
	{
		this.layout.toggleMaximizedGroup(this.group.id);
	}

	public fitToContent(): void
	{
		const scroll = this.scrollRef?.nativeElement;
		if (scroll) {
			this.layout.fitHeight({kind: 'group', groupId: this.group.id}, PanelContentHeight.of(scroll));
		}
	}

	public onWindowDragStart(event: PointerEvent): void
	{
		if (this.maximized) {
			return;
		}
		event.preventDefault();
		const pointerId = event.pointerId;
		const startClientX = event.clientX;
		const startClientY = event.clientY;
		const startX = this.group.x;
		const startY = this.group.y;
		const groupId = this.group.id;

		const onMove = (e: PointerEvent): void => {
			if (e.pointerId !== pointerId) return;
			this.layout.moveGroup(groupId, startX + (e.clientX - startClientX), startY + (e.clientY - startClientY));
			const point = this.layout.pointerToContent(e.clientX, e.clientY);
			this.layout.updateDragPreview(point.x, point.y, groupId);
		};

		const onUp = (e: PointerEvent): void => {
			if (e.pointerId !== pointerId) return;
			document.removeEventListener('pointermove', onMove);
			document.removeEventListener('pointerup', onUp);
			document.removeEventListener('pointercancel', onUp);
			this.layout.completeGroupDrag(groupId);
		};

		document.addEventListener('pointermove', onMove);
		document.addEventListener('pointerup', onUp);
		document.addEventListener('pointercancel', onUp);
	}

	public onResizeStart(event: PointerEvent, horizontal: boolean, vertical: boolean): void
	{
		event.preventDefault();
		const pointerId = event.pointerId;
		const startClientX = event.clientX;
		const startClientY = event.clientY;
		const startWidth = this.group.width;
		const startHeight = this.group.height;
		const groupId = this.group.id;

		const onMove = (e: PointerEvent): void => {
			if (e.pointerId !== pointerId) return;
			this.layout.resizeGroup(
				groupId,
				horizontal ? startWidth + (e.clientX - startClientX) : startWidth,
				vertical ? startHeight + (e.clientY - startClientY) : startHeight,
			);
		};

		const onUp = (e: PointerEvent): void => {
			if (e.pointerId !== pointerId) return;
			document.removeEventListener('pointermove', onMove);
			document.removeEventListener('pointerup', onUp);
			document.removeEventListener('pointercancel', onUp);
		};

		document.addEventListener('pointermove', onMove);
		document.addEventListener('pointerup', onUp);
		document.addEventListener('pointercancel', onUp);
	}

	public onTabPointerDown(event: PointerEvent, panelId: string): void
	{
		event.preventDefault();
		event.stopPropagation();

		const pointerId = event.pointerId;
		const startClientX = event.clientX;
		const startClientY = event.clientY;
		const groupId = this.group.id;
		// The tab sits at the window's top-left, so the pointer's offset inside it is also its offset inside whichever window the tab ends up in.
		const tabRect = (event.currentTarget as HTMLElement).getBoundingClientRect();
		const grabX = startClientX - tabRect.left;
		const grabY = startClientY - tabRect.top;
		let detached = false;

		const onMove = (e: PointerEvent): void => {
			if (e.pointerId !== pointerId) return;
			if (!detached) {
				if (Math.abs(e.clientX - startClientX) + Math.abs(e.clientY - startClientY) < 8) return;
				detached = true;
				this.layout.floatPanel(panelId);
			}
			const point = this.layout.pointerToContent(e.clientX, e.clientY);
			this.layout.dragFloatingTo(panelId, point.x, point.y, grabX, grabY);
			this.layout.updateDragPreview(point.x, point.y, this.layout.groupIdOf(panelId));
		};

		const onUp = (e: PointerEvent): void => {
			if (e.pointerId !== pointerId) return;
			document.removeEventListener('pointermove', onMove);
			document.removeEventListener('pointerup', onUp);
			document.removeEventListener('pointercancel', onUp);
			if (detached) {
				this.layout.completeFloatDrag(panelId);
			} else if (e.type !== 'pointercancel') {
				this.layout.selectFloatingTab(groupId, panelId);
			}
		};

		document.addEventListener('pointermove', onMove);
		document.addEventListener('pointerup', onUp);
		document.addEventListener('pointercancel', onUp);
	}

}
