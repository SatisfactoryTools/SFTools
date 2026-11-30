import {GraphTouchGestureHandlers} from '@src/Components/Planner/GraphTouchGestureHandlers';

/**
 * Blank-canvas touches are kept from x6 (capture-phase stopPropagation) so its panning doesn't fight the pinch; the pan is re-implemented here. The touchend after a long press or double tap is cancelled, so no synthesized mousedown closes the context menu it just opened.
 * On a node or connection x6 gets the touchstart, but its moves only once the finger has clearly left the hold area: x6 drags on the first move, so a held finger used to nudge the node instead of opening the menu. After a long press x6 gets no moves at all.
 */
export class GraphTouchGestures
{

	private static readonly LONG_PRESS_MS = 500;
	private static readonly TAP_MAX_MS = 350;
	private static readonly DOUBLE_TAP_MS = 350;
	private static readonly DOUBLE_TAP_RADIUS = 30;
	private static readonly MOVE_TOLERANCE = 10;
	/** Wider on a node or connection: a finger rolls and a pen shakes while held. Chrome holds back moves under ~15px by itself, so this must clear that by a margin to help at all. */
	private static readonly CELL_HOLD_TOLERANCE = 24;

	private start: {x: number; y: number; time: number; target: Element; onCell: boolean} | null = null;
	private last: {x: number; y: number} | null = null;
	private moved = false;
	private longPressTimer: ReturnType<typeof setTimeout> | null = null;
	/** A long press (ours or the browser's native one) happened in this touch - swallow its end. */
	private pressHandled = false;
	private pinch: {distance: number; centerX: number; centerY: number} | null = null;
	/** After a pinch, a leftover finger is ignored until all lift - its pan state predates the pinch and would jump the canvas. */
	private pinchSettling = false;
	private lastTap: {x: number; y: number; time: number} | null = null;
	private touchReported = false;

	private readonly touchStartListener = (event: TouchEvent) => this.onTouchStart(event);
	private readonly touchMoveListener = (event: TouchEvent) => this.onTouchMove(event);
	private readonly touchEndListener = (event: TouchEvent) => this.onTouchEnd(event);
	private readonly contextMenuListener = () => this.onNativeContextMenu();

	public constructor(
		private readonly container: HTMLElement,
		private readonly handlers: GraphTouchGestureHandlers,
	)
	{
	}

	public attach(): void
	{
		this.container.style.touchAction = 'none';
		this.container.addEventListener('touchstart', this.touchStartListener, {capture: true, passive: false});
		this.container.addEventListener('touchmove', this.touchMoveListener, {capture: true, passive: false});
		this.container.addEventListener('touchend', this.touchEndListener, {capture: true, passive: false});
		this.container.addEventListener('touchcancel', this.touchEndListener, {capture: true, passive: false});
		this.container.addEventListener('contextmenu', this.contextMenuListener, {capture: true});
	}

	public detach(): void
	{
		this.cancelLongPress();
		this.container.removeEventListener('touchstart', this.touchStartListener, {capture: true});
		this.container.removeEventListener('touchmove', this.touchMoveListener, {capture: true});
		this.container.removeEventListener('touchend', this.touchEndListener, {capture: true});
		this.container.removeEventListener('touchcancel', this.touchEndListener, {capture: true});
		this.container.removeEventListener('contextmenu', this.contextMenuListener, {capture: true});
	}

	private onTouchStart(event: TouchEvent): void
	{
		if (!this.touchReported) {
			this.touchReported = true;
			this.handlers.onTouchUsed();
		}

		if (event.touches.length === 1) {
			const touch = event.touches[0];
			const target = event.target instanceof Element ? event.target : this.container;
			const onCell = this.handlers.isCellElement(target);
			this.start = {x: touch.clientX, y: touch.clientY, time: performance.now(), target, onCell};
			this.last = {x: touch.clientX, y: touch.clientY};
			this.moved = false;
			this.pressHandled = false;
			this.pinch = null;
			this.pinchSettling = false;
			if (!onCell) {
				event.stopPropagation();
			}
			this.cancelLongPress();
			this.longPressTimer = setTimeout(() => {
				this.longPressTimer = null;
				if (this.start && !this.moved && !this.pinch) {
					this.pressHandled = true;
					this.handlers.onLongPress(this.start.x, this.start.y, this.start.target);
				}
			}, GraphTouchGestures.LONG_PRESS_MS);
			return;
		}

		if (event.touches.length === 2) {
			event.stopPropagation();
			this.cancelLongPress();
			this.lastTap = null;
			this.pinchSettling = false;
			const [a, b] = [event.touches[0], event.touches[1]];
			this.pinch = {
				distance: this.distance(a, b),
				centerX: (a.clientX + b.clientX) / 2,
				centerY: (a.clientY + b.clientY) / 2,
			};
		}
	}

	private onTouchMove(event: TouchEvent): void
	{
		if (this.pinch && event.touches.length >= 2) {
			event.preventDefault();
			event.stopPropagation();
			const [a, b] = [event.touches[0], event.touches[1]];
			const distance = this.distance(a, b);
			const centerX = (a.clientX + b.clientX) / 2;
			const centerY = (a.clientY + b.clientY) / 2;
			if (this.pinch.distance > 0) {
				this.handlers.onPinch(distance / this.pinch.distance, centerX, centerY);
			}
			this.handlers.onPan(centerX - this.pinch.centerX, centerY - this.pinch.centerY);
			this.pinch = {distance, centerX, centerY};
			return;
		}

		if (this.pinchSettling) {
			event.preventDefault();
			event.stopPropagation();
			return;
		}

		if (!this.start || !this.last || event.touches.length !== 1) {
			return;
		}
		const touch = event.touches[0];
		const distance = Math.hypot(touch.clientX - this.start.x, touch.clientY - this.start.y);
		if (this.start.onCell && (this.pressHandled || (!this.moved && distance <= GraphTouchGestures.CELL_HOLD_TOLERANCE))) {
			// x6 starts the drag from its own touchstart point, so once let through the node catches up with the finger.
			event.preventDefault();
			event.stopPropagation();
			return;
		}
		if (distance > (this.start.onCell ? GraphTouchGestures.CELL_HOLD_TOLERANCE : GraphTouchGestures.MOVE_TOLERANCE)) {
			this.moved = true;
			this.cancelLongPress();
		}
		if (!this.start.onCell) {
			event.preventDefault();
			event.stopPropagation();
			this.handlers.onPan(touch.clientX - this.last.x, touch.clientY - this.last.y);
		}
		this.last = {x: touch.clientX, y: touch.clientY};
	}

	private onTouchEnd(event: TouchEvent): void
	{
		this.cancelLongPress();

		if (this.pinch || this.pinchSettling) {
			event.stopPropagation();
			if (event.touches.length < 2) {
				this.pinch = null;
				this.start = null;
				this.last = null;
				this.pinchSettling = event.touches.length > 0;
			}
			// A finger lifted after pinching is not a tap.
			this.lastTap = null;
			return;
		}

		if (this.pressHandled) {
			event.preventDefault();
			this.pressHandled = false;
			this.start = null;
			return;
		}

		const start = this.start;
		this.start = null;
		if (!start || this.moved) {
			return;
		}
		if (!start.onCell) {
			event.stopPropagation();
		}
		const now = performance.now();
		if (now - start.time > GraphTouchGestures.TAP_MAX_MS) {
			return;
		}
		const previous = this.lastTap;
		if (previous && now - previous.time < GraphTouchGestures.DOUBLE_TAP_MS && Math.hypot(previous.x - start.x, previous.y - start.y) < GraphTouchGestures.DOUBLE_TAP_RADIUS) {
			event.preventDefault();
			this.lastTap = null;
			this.handlers.onDoubleTap(start.x, start.y, start.target);
			return;
		}
		this.lastTap = {x: start.x, y: start.y, time: now};
	}

	/** Android long press opens a native context menu - do not open a second one. */
	private onNativeContextMenu(): void
	{
		if (this.start) {
			this.cancelLongPress();
			this.pressHandled = true;
		}
	}

	private cancelLongPress(): void
	{
		if (this.longPressTimer !== null) {
			clearTimeout(this.longPressTimer);
			this.longPressTimer = null;
		}
	}

	private distance(a: Touch, b: Touch): number
	{
		return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
	}

}
