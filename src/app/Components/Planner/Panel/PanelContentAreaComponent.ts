import {AfterViewChecked, AfterViewInit, Component, ElementRef, Input, OnDestroy, ViewChild, ChangeDetectionStrategy, signal, untracked} from '@angular/core';
import {NgComponentOutlet} from '@angular/common';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {BsDropdownModule} from 'ngx-bootstrap/dropdown';
import {faAnglesRight, faDownLeftAndUpRightToCenter, faUpRightAndDownLeftFromCenter, faXmark} from '@fortawesome/free-solid-svg-icons';
import {AppTooltipDirective} from '@src/Components/Common/AppTooltipDirective';
import {HelpButtonComponent} from '@src/Components/Help/HelpButtonComponent';
import {PanelDefinition} from '@src/Components/Planner/Panel/PanelDefinition';
import {PanelLayoutService} from '@src/Components/Planner/Panel/PanelLayoutService';
import {PanelSide} from '@src/Components/Planner/Panel/PanelSide';
import {TabArrangement} from '@src/Components/Planner/Panel/TabArrangement';
import {TabOverflowMeasurer} from '@src/Components/Planner/Panel/TabOverflowMeasurer';
import {PanelContentHeight} from '@src/Components/Planner/Panel/PanelContentHeight';

@Component({
	selector: 'panel-content-area',
	templateUrl: './PanelContentAreaComponent.html',
	imports: [NgComponentOutlet, FaIconComponent, BsDropdownModule, AppTooltipDirective, HelpButtonComponent],
	changeDetection: ChangeDetectionStrategy.Eager,
	styles: [`
		:host { display: block; width: 100%; height: 100%; position: relative; }
		.area {
			position: relative;
			width: 100%;
			height: 100%;
			background: #213040;
			overflow: hidden;
			display: flex;
			flex-direction: column;
		}
		.tabbar {
			position: relative;
			display: flex;
			align-items: stretch;
			height: 36px;
			flex: none;
			background: #1b2834;
			border-bottom: 1px solid #34475a;
			user-select: none;
		}
		.tabs {
			display: flex;
			align-items: stretch;
			flex: 1;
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
			/* The tab is a drag handle: the browser must not take the gesture
			   for a pan/zoom on a touch screen, or the drag never happens. */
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
		.tab-help {
			display: flex;
			align-items: center;
			flex: none;
			padding: 0 0.4rem;
		}
		.tab-overflow { display: flex; flex: none; }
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
		.maximized .resize-handle { display: none; }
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
		.area-border-right  { border-right:  3px solid rgba(var(--bs-primary-rgb), 0.45); }
		.area-border-left   { border-left:   3px solid rgba(var(--bs-primary-rgb), 0.45); }
		.area-border-bottom { border-bottom: 3px solid rgba(var(--bs-primary-rgb), 0.45); }
		.area-scroll {
			flex: 1;
			overflow-y: auto;
			overflow-x: hidden;
			container-type: inline-size;
			container-name: panel;
		}
		.resize-handle {
			position: absolute;
			background: transparent;
			z-index: 2;
			transition: background 0.15s;
		}
		.resize-handle:hover, .resize-handle.resizing {
			background: rgba(80, 130, 255, 0.35);
		}
		.rh-right  { right:  -6px; top: 0; bottom: 0; width:  12px; cursor: ew-resize; touch-action: none; }
		.rh-left   { left:   -6px; top: 0; bottom: 0; width:  12px; cursor: ew-resize; touch-action: none; }
		.rh-bottom { bottom: -6px; left: 0; right:  0; height: 12px; cursor: ns-resize; touch-action: none; }
	`],
})
export class PanelContentAreaComponent implements AfterViewInit, AfterViewChecked, OnDestroy
{

	private static readonly OVERFLOW_BUTTON_WIDTH = 30;

	@Input() public side!: PanelSide;

	public readonly faAnglesRight = faAnglesRight;
	public readonly faXmark = faXmark;
	public readonly faMaximize = faUpRightAndDownLeftFromCenter;
	public readonly faRestore = faDownLeftAndUpRightToCenter;

	public isResizing = false;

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
		return this.measurer.arrange(measured.available, measured.widths, PanelContentAreaComponent.OVERFLOW_BUTTON_WIDTH, tabs.findIndex(tab => tab.id === activeId));
	}

	public get overflowHasActive(): boolean
	{
		const activeId = this.activePanel?.id;
		return this.overflowTabs.some(tab => tab.id === activeId);
	}

	/** The bar draws the active tab first while it would not fit, so picking one needs no reordering. */
	public selectOverflowTab(panelId: string): void
	{
		this.layout.selectTab(this.side, panelId);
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

	public get activePanel(): PanelDefinition | null
	{
		switch (this.side) {
			case 'left':  return this.layout.activeLeft();
			case 'right': return this.layout.activeRight();
			case 'top':   return this.layout.activeTop();
		}
	}

	public get tabs(): PanelDefinition[]
	{
		return this.layout.tabsFor(this.side);
	}

	public get maximized(): boolean
	{
		return this.layout.isMaximizedSide(this.side);
	}

	public toggleMaximized(): void
	{
		this.layout.toggleMaximizedSide(this.side);
	}

	/** Like autofit in a spreadsheet: only on request, never by itself, so the graph does not jump around. */
	public fitToContent(): void
	{
		const scroll = this.scrollRef?.nativeElement;
		if (this.side !== 'top' || !scroll) {
			return;
		}
		this.layout.fitHeight({kind: 'side', side: 'top'}, PanelContentHeight.of(scroll));
	}

	public get borderClass(): string
	{
		switch (this.side) {
			case 'left':  return 'area-border-right';
			case 'right': return 'area-border-left';
			case 'top':   return 'area-border-bottom';
		}
	}

	public get handleClass(): string
	{
		switch (this.side) {
			case 'left':  return 'rh-right';
			case 'right': return 'rh-left';
			case 'top':   return 'rh-bottom';
		}
	}

	public onTabPointerDown(event: PointerEvent, panelId: string): void
	{
		event.preventDefault();

		const pointerId = event.pointerId;
		const startClientX = event.clientX;
		const startClientY = event.clientY;
		// The unpinned window puts this tab at its top-left, so the pointer's offset inside the tab keeps the grab point under the pointer.
		const tabRect = (event.currentTarget as HTMLElement).getBoundingClientRect();
		const grabX = startClientX - tabRect.left;
		const grabY = startClientY - tabRect.top;
		let unpinned = false;

		const onMove = (e: PointerEvent): void => {
			if (e.pointerId !== pointerId) return;
			if (!unpinned) {
				if (Math.abs(e.clientX - startClientX) + Math.abs(e.clientY - startClientY) < 8) return;
				unpinned = true;
				this.layout.floatPanel(panelId);
			}
			const point = this.layout.pointerToContent(e.clientX, e.clientY);
			this.layout.dragFloatingTo(panelId, point.x, point.y, grabX, grabY);
			this.layout.updateDragPreview(point.x, point.y, this.layout.groupIdOf(panelId));
		};

		// A cancelled pointer (the browser claimed the touch for its own gesture) ends the drag here instead of leaving the listeners hanging.
		const onUp = (e: PointerEvent): void => {
			if (e.pointerId !== pointerId) return;
			document.removeEventListener('pointermove', onMove);
			document.removeEventListener('pointerup', onUp);
			document.removeEventListener('pointercancel', onUp);
			if (unpinned) {
				this.layout.completeFloatDrag(panelId);
			} else if (e.type !== 'pointercancel') {
				this.layout.selectTab(this.side, panelId);
			}
		};

		document.addEventListener('pointermove', onMove);
		document.addEventListener('pointerup', onUp);
		document.addEventListener('pointercancel', onUp);
	}

	public onResizeStart(event: PointerEvent): void
	{
		event.preventDefault();
		(event.target as HTMLElement).setPointerCapture(event.pointerId);
		const pointerId = event.pointerId;
		const startX = event.clientX;
		const startY = event.clientY;
		const startSize = this.layout.sizes()[this.side];
		this.isResizing = true;

		const onMove = (e: PointerEvent): void => {
			if (e.pointerId !== pointerId) return;
			let newSize: number;
			if (this.side === 'left') {
				newSize = startSize + (e.clientX - startX);
			} else if (this.side === 'right') {
				newSize = startSize - (e.clientX - startX);
			} else {
				newSize = startSize + (e.clientY - startY);
			}
			this.layout.setSize(this.side, newSize);
		};

		const onUp = (e: PointerEvent): void => {
			if (e.pointerId !== pointerId) return;
			this.isResizing = false;
			document.removeEventListener('pointermove', onMove);
			document.removeEventListener('pointerup', onUp);
			document.removeEventListener('pointercancel', onUp);
		};

		document.addEventListener('pointermove', onMove);
		document.addEventListener('pointerup', onUp);
		document.addEventListener('pointercancel', onUp);
	}

}
