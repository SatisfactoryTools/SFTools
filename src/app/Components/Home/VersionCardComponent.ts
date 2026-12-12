import {Component, ChangeDetectionStrategy, Input} from '@angular/core';
import {NgTemplateOutlet} from '@angular/common';
import {RouterLink} from '@angular/router';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {faArrowRight, faDiagramProject, faXmark} from '@fortawesome/free-solid-svg-icons';
import {ConfirmDialogService} from '@src/Components/Common/ConfirmDialogService';
import {VersionTag} from '@src/Components/Home/VersionTag';
import {Version} from '@src/Model/API/Schema/Version';
import {WorldDataPayload} from '@src/Model/API/Schema/World/WorldDataPayload';
import {AuthService} from '@src/Model/Auth/AuthService';
import {VersionManager} from '@src/Model/Data/VersionManager';
import {WorldSettingsLabels} from '@src/Model/Data/WorldSettingsLabels';
import {OfflineVersionsService} from '@src/Model/Desktop/OfflineVersionsService';
import {ConnectivityService} from '@src/Model/Network/ConnectivityService';
import {LocalPlanStoreBackend} from '@src/Model/Planner/LocalPlanStoreBackend';
import {PlanCountsService} from '@src/Model/Planner/PlanCountsService';
import {PlannerLocationService} from '@src/Model/Planner/PlannerLocationService';
import {Plural} from '@src/Model/Plural';
import {RelativeTimeFormatter} from '@src/Model/RelativeTimeFormatter';
import {AppStorage} from '@src/Model/Storage/AppStorage';

@Component({
	selector: 'version-card',
	templateUrl: './VersionCardComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [RouterLink, FaIconComponent, NgTemplateOutlet],
	styles: [`
		/* The card itself is the grid item, so cards in one row keep the same height. */
		:host {
			display: contents;
		}
		.version-card {
			position: relative;
			display: flex;
			align-items: center;
			gap: 0.75rem;
			min-height: 84px;
			padding: 0.85rem 1rem;
			background: var(--bs-dark);
			border: 1px solid #4e5d6c;
			border-left: 4px solid var(--bs-primary);
			color: inherit;
			text-decoration: none;
			transition: border-color 0.15s, transform 0.15s, box-shadow 0.15s;
		}
		.version-card:hover {
			border-color: var(--bs-primary);
			transform: translateY(-2px);
			box-shadow: 0 0.6rem 1.5rem rgba(0, 0, 0, 0.4);
		}
		.version-card.experimental { border-left-color: #f0ad4e; }
		.version-card.custom { border-left-color: #5bc0de; }
		.version-card.featured {
			background: rgba(var(--bs-primary-rgb), 0.12);
		}
		.version-main {
			flex-grow: 1;
			min-width: 0;
		}
		.version-name {
			display: flex;
			align-items: center;
			flex-wrap: wrap;
			gap: 0.4rem;
			font-weight: 600;
			font-size: 1.05rem;
			margin-bottom: 0.35rem;
		}
		.version-arrow {
			color: var(--sf-muted);
			transition: transform 0.15s, color 0.15s;
		}
		.version-card:hover .version-arrow {
			color: #fff;
			transform: translateX(3px);
		}
		.version-link {
			color: inherit;
			text-decoration: none;
		}
		.remove-btn {
			position: absolute;
			top: 0.35rem;
			right: 0.35rem;
			z-index: 2;
			opacity: 0;
			transition: opacity 0.15s;
		}
		.version-card:hover .remove-btn,
		.remove-btn:focus-visible {
			opacity: 1;
		}
		@media (hover: none) {
			.remove-btn { opacity: 1; }
		}
		.game-range {
			font-size: 0.8rem;
			color: var(--sf-muted);
			margin: -0.15rem 0 0.4rem;
		}
		.last-opened {
			font-size: 0.7rem;
			font-weight: 600;
			text-transform: uppercase;
			letter-spacing: 0.04em;
			color: #f0ad4e;
		}

		.tags {
			display: flex;
			flex-wrap: wrap;
			gap: 0.3rem;
		}
		.tag {
			font-size: 0.72rem;
			line-height: 1.2;
			padding: 0.2rem 0.45rem;
			background: rgba(255, 255, 255, 0.08);
			color: #c5d0db;
			white-space: nowrap;
		}
		.tag-official { background: rgba(var(--bs-primary-rgb), 0.25); color: #f9caa8; }
		.tag-experimental { background: rgba(240, 173, 78, 0.25); color: #f7d08a; }
		.tag-ficsmas { background: rgba(217, 83, 79, 0.28); color: #f3a6a3; }
		.tag-custom { background: rgba(91, 192, 222, 0.22); color: #a6e3f2; }
		.tag-mods { background: rgba(156, 39, 176, 0.28); color: #d9a3e6; }
		.tag-world { background: rgba(92, 184, 92, 0.22); color: #a8dea8; }
		.tag-offline { background: rgba(32, 201, 151, 0.22); color: #8fe3c8; }
		.tag-unavailable { background: rgba(134, 142, 150, 0.25); color: #c3c9cf; }
		.plan-meta {
			display: flex;
			flex-direction: column;
			align-items: flex-end;
			gap: 0.1rem;
			font-size: 0.8rem;
			color: var(--sf-muted);
			white-space: nowrap;
			text-align: right;
		}
		.plan-meta .count {
			display: inline-flex;
			align-items: center;
			gap: 0.35rem;
			color: #c5d0db;
		}
		.plan-meta .edited {
			font-size: 0.72rem;
		}
	`],
})
export class VersionCardComponent
{

	public readonly faArrowRight = faArrowRight;
	public readonly faDiagramProject = faDiagramProject;
	public readonly faXmark = faXmark;

	@Input({required: true}) public version!: Version;
	@Input() public featured = false;
	@Input() public removable = false;

	private readonly localPlanStore: LocalPlanStoreBackend;

	public constructor(
		private readonly confirmDialog: ConfirmDialogService,
		protected readonly versionManager: VersionManager,
		private readonly auth: AuthService,
		private readonly planCounts: PlanCountsService,
		private readonly plannerLocation: PlannerLocationService,
		private readonly offlineVersions: OfflineVersionsService,
		private readonly connectivity: ConnectivityService,
		storage: AppStorage,
	)
	{
		this.localPlanStore = new LocalPlanStoreBackend(storage, versionManager, plannerLocation);
	}

	public get plannerLink(): string[]
	{
		return ['/', this.versionManager.urlSlug(this.version), 'planner'];
	}

	public get lastVisited(): boolean
	{
		const location = this.plannerLocation.location();
		return location !== null && this.versionManager.findByUrlSlug(location.versionSlug)?.id === this.version.id;
	}

	public get planCountLabel(): string | null
	{
		const local = this.localPlanStore.countPlans(this.version.id);
		if (!this.auth.isAuthenticated()) {
			return local === 0 ? null : Plural.count(local, 'plan');
		}
		const account = this.planCounts.countFor(this.version.id)?.planCount ?? 0;
		const parts: string[] = [];
		if (account > 0) {
			parts.push(Plural.count(account, 'plan'));
		}
		if (local > 0) {
			parts.push(account > 0 ? `${local} on this device` : `${Plural.count(local, 'plan')} on this device`);
		}
		return parts.length === 0 ? null : parts.join(' · ');
	}

	public get lastEditedLabel(): string | null
	{
		const count = this.planCounts.countFor(this.version.id);
		if (count === null || count.planCount === 0) {
			return null;
		}
		const ago = RelativeTimeFormatter.ago(count.lastPlanUpdatedAt);
		return ago === '' ? null : `edited ${ago}`;
	}

	public get tags(): VersionTag[]
	{
		const version = this.version;
		const tags: VersionTag[] = [];

		if (!version.custom) {
			tags.push(version.official ? {label: 'Official release', tone: 'official'} : {label: 'Public version', tone: 'official'});
		}
		if (version.experimental) {
			tags.push({label: 'Experimental', tone: 'experimental'});
		}
		if (version.ficsmas) {
			tags.push({label: 'FICSMAS', tone: 'ficsmas'});
		}

		const base = version.baseVersion === null ? null : this.versionManager.findById(version.baseVersion);
		if (base !== null) {
			tags.push({label: `Based on ${base.name}`, tone: 'custom'});
		}
		if (version.recipeCost !== 1) {
			tags.push({label: `recipe cost ×${version.recipeCost}`, tone: 'modifier'});
		}
		if (version.powerCost !== 1) {
			tags.push({label: `power cost ×${version.powerCost}`, tone: 'modifier'});
		}

		const modCount = version.mods?.length ?? 0;
		if (modCount > 0) {
			tags.push({label: Plural.count(modCount, 'mod'), tone: 'mods'});
		}
		if (version.worldData) {
			tags.push(...this.worldTags(version.worldData, version.custom));
		}
		if (this.offlineVersions.available) {
			if (this.offlineVersions.isOffline(version)) {
				tags.push({label: 'Offline', tone: 'offline'});
			} else if (!this.connectivity.online()) {
				tags.push({label: 'Not downloaded', tone: 'unavailable'});
			}
		}
		return tags;
	}

	// Vanilla generation settings on a custom version mean the counts were edited by hand; on a public version they are just the default world.
	private worldTags(world: WorldDataPayload, custom: boolean): VersionTag[]
	{
		const vanilla = (world.mode ?? 'none') === 'none' && (world.purity ?? 'no-change') === 'no-change';
		if (vanilla) {
			return custom ? [{label: 'edited resources', tone: 'world'}] : [];
		}
		return WorldSettingsLabels.tags(world).map(label => ({label, tone: 'world'}));
	}

	/** Only removes the user's link (or localStorage entry) - the version itself is shared and keeps existing. */
	public async remove(): Promise<void>
	{
		const plans = this.localPlanStore.countPlans(this.version.id) + (this.planCounts.countFor(this.version.id)?.planCount ?? 0);
		const message = plans === 0
			? `Remove "${this.version.name}" from your versions?`
			: `Remove "${this.version.name}" from your versions? It has ${Plural.count(plans, 'plan')}. ${plans === 1 ? 'It' : 'They'} will be hidden with the version.`;
		if (await this.confirmDialog.ask({message, confirmLabel: 'Remove', danger: true})) {
			this.versionManager.removeCustomVersion(this.version);
		}
	}

}
