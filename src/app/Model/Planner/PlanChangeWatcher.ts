import {Injectable, NgZone} from '@angular/core';
import {PlanManager} from '@src/Model/Planner/PlanManager';

/** Brings in plans saved from another tab or device: when the page is looked at again, every few minutes while it is visible, and at once when another tab of this browser saved. */
@Injectable({providedIn: 'root'})
export class PlanChangeWatcher
{

	private static readonly INTERVAL = 3 * 60_000;
	/** Focus and visibility often fire together, and switching windows back and forth should not refetch every time. */
	private static readonly MIN_GAP = 15_000;
	private static readonly CHANNEL = 'sftools.plans';

	private started = false;
	private lastCheck = 0;
	private channel: BroadcastChannel | null = null;
	/** Another tab saves about once a second while someone edits there; one check after the burst is enough. */
	private broadcastTimer: ReturnType<typeof setTimeout> | null = null;

	public constructor(
		private readonly planManager: PlanManager,
		private readonly zone: NgZone,
	)
	{
	}

	public start(): void
	{
		if (this.started) {
			return;
		}
		this.started = true;
		window.addEventListener('focus', () => this.check(false));
		document.addEventListener('visibilitychange', () => {
			if (document.visibilityState === 'visible') {
				this.check(false);
			}
		});
		this.zone.runOutsideAngular(() => setInterval(() => {
			if (document.visibilityState === 'visible') {
				this.zone.run(() => this.check(true));
			}
		}, PlanChangeWatcher.INTERVAL));

		if (typeof BroadcastChannel !== 'undefined') {
			this.channel = new BroadcastChannel(PlanChangeWatcher.CHANNEL);
			this.channel.onmessage = () => {
				if (this.broadcastTimer !== null) {
					clearTimeout(this.broadcastTimer);
				}
				this.broadcastTimer = setTimeout(() => {
					this.broadcastTimer = null;
					this.zone.run(() => this.check(true));
				}, 3_000);
			};
			this.planManager.savedToAccount.subscribe(versionId => this.channel?.postMessage({versionId}));
		}
	}

	private check(force: boolean): void
	{
		const now = Date.now();
		if (!force && now - this.lastCheck < PlanChangeWatcher.MIN_GAP) {
			return;
		}
		this.lastCheck = now;
		this.planManager.refreshFromServer();
	}

}
