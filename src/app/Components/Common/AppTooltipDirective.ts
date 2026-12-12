import {Directive, ElementRef, OnDestroy, Renderer2, ViewContainerRef, afterRenderEffect, input} from '@angular/core';
import {ComponentLoaderFactory} from 'ngx-bootstrap/component-loader';
import {PositioningService} from 'ngx-bootstrap/positioning';
import {TooltipConfig, TooltipDirective} from 'ngx-bootstrap/tooltip';

/** Replaces the library tooltip app-wide: out of the box a tooltip is only kept inside its nearest scrolling ancestor (usually a narrow panel), so wide labels got squeezed against their trigger. The window is the boundary here. */
@Directive({
	selector: '[tooltip], [tooltipHtml]',
	exportAs: 'bs-tooltip',
	providers: [ComponentLoaderFactory, PositioningService],
	host: {
		'(click)': 'hide()',
		'(focusout)': 'hide()',
	},
})
export class AppTooltipDirective extends TooltipDirective implements OnDestroy
{

	public override readonly boundariesElement = input<'viewport' | 'scrollParent' | 'window' | undefined>('viewport');

	private static openTooltip: AppTooltipDirective | null = null;
	/** A tap fires made-up mouse events afterwards, and a tooltip opened by them never closes again. */
	private static touchInUse = false;
	private static listening = false;

	private writtenLabel: string | null = null;
	private textObserver: MutationObserver | null = null;

	/** Icon-only buttons get their name from the tooltip, so a nameless button cannot be forgotten. */
	private readonly ariaLabelSync = afterRenderEffect(() => {
		const tooltip = this.tooltip();
		this.observeText();
		this.syncAriaLabel(tooltip);
	});

	public constructor(
		viewContainerRef: ViewContainerRef,
		loaderFactory: ComponentLoaderFactory,
		config: TooltipConfig,
		private readonly host: ElementRef<HTMLElement>,
		renderer: Renderer2,
		positioning: PositioningService,
	)
	{
		super(viewContainerRef, loaderFactory, config, host, renderer, positioning);
		AppTooltipDirective.listenForInput();
		this.onShown.subscribe(() => {
			const previous = AppTooltipDirective.openTooltip;
			AppTooltipDirective.openTooltip = this;
			if (previous !== null && previous !== this) {
				previous.hide();
			}
		});
		this.onHidden.subscribe(() => {
			if (AppTooltipDirective.openTooltip === this) {
				AppTooltipDirective.openTooltip = null;
			}
		});
	}

	public override show(): void
	{
		if (AppTooltipDirective.touchInUse || matchMedia('(pointer: coarse)').matches) {
			return;
		}
		super.show();
	}

	public override ngOnDestroy(): void
	{
		if (AppTooltipDirective.openTooltip === this) {
			AppTooltipDirective.openTooltip = null;
		}
		this.textObserver?.disconnect();
		super.ngOnDestroy();
	}

	private static listenForInput(): void
	{
		if (AppTooltipDirective.listening) {
			return;
		}
		AppTooltipDirective.listening = true;
		const track = (event: PointerEvent): void => {
			AppTooltipDirective.touchInUse = event.pointerType === 'touch';
		};
		document.addEventListener('pointerdown', track, true);
		document.addEventListener('pointermove', track, true);
		document.addEventListener('keydown', () => AppTooltipDirective.touchInUse = false, true);
	}

	/** A label can appear or vanish without the tooltip changing (tab strips drop their labels when narrow). */
	private observeText(): void
	{
		if (this.textObserver === null) {
			this.textObserver = new MutationObserver(() => this.syncAriaLabel(this.tooltip()));
			this.textObserver.observe(this.host.nativeElement, {childList: true, subtree: true, characterData: true});
		}
	}

	private syncAriaLabel(tooltip: unknown): void
	{
		const host = this.host.nativeElement;
		const current = host.getAttribute('aria-label');
		const ours = current !== null && current === this.writtenLabel;
		if ((current !== null && !ours) || host.hasAttribute('aria-labelledby')) {
			return;
		}
		const hasText = (host.textContent ?? '').trim() !== '';
		let label = typeof tooltip === 'string' && !hasText ? tooltip.trim() : '';
		if (label !== '' && host.hasAttribute('aria-keyshortcuts')) {
			label = label.replace(/\s*\([^()]+\)$/, '');
		}
		if (label === '') {
			if (ours) {
				host.removeAttribute('aria-label');
			}
			this.writtenLabel = null;
			return;
		}
		host.setAttribute('aria-label', label);
		this.writtenLabel = label;
	}

}
