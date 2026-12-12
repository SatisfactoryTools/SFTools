import {Component, ChangeDetectionStrategy, Input, Optional} from '@angular/core';
import {ActivatedRoute, Router, UrlTree} from '@angular/router';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {faMap} from '@fortawesome/free-solid-svg-icons';
import {CodexMapTopics} from '@src/Components/Codex/CodexMapTopics';
import {PanelMapLocation} from '@src/Components/Map/PanelMapLocation';
import {PanelLayoutService} from '@src/Components/Planner/Panel/PanelLayoutService';
import {VersionManager} from '@src/Model/Data/VersionManager';
import {MapLayerCodec} from '@src/Model/Map/MapLayerCodec';
import {MapTopic} from '@src/Model/Map/MapTopic';
import {MapTopicCatalog} from '@src/Model/Map/MapTopicCatalog';

/** "Show all Bauxite nodes on the map →": the map topic page, or inside the planner the Map panel with the same layers. */
@Component({
	selector: 'codex-map-link',
	template: `
		@if (href(); as link) {
			<a [attr.href]="link" (click)="open($event)"><fa-icon [icon]="faMap" class="me-1"></fa-icon>{{ text() }} &rarr;</a>
		}
	`,
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [FaIconComponent],
})
export class CodexMapLinkComponent
{

	public readonly faMap = faMap;

	@Input({required: true}) public topic!: MapTopic;

	private readonly codec = new MapLayerCodec();

	public constructor(
		private readonly versionManager: VersionManager,
		private readonly router: Router,
		private readonly route: ActivatedRoute,
		@Optional() private readonly panelLayout: PanelLayoutService | null,
	)
	{
	}

	protected text(): string
	{
		return CodexMapTopics.linkText(this.topic);
	}

	protected href(): string | null
	{
		const tree = this.urlTree();
		return tree === null ? null : this.router.serializeUrl(tree);
	}

	protected open(event: MouseEvent): boolean
	{
		const tree = this.urlTree();
		if (tree === null || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) {
			return true;
		}
		event.preventDefault();
		void this.router.navigateByUrl(tree);
		this.panelLayout?.focusPanel('map');
		return false;
	}

	private urlTree(): UrlTree | null
	{
		if (this.panelLayout !== null) {
			// The panel's own map starts from the plain default, so the topic's layers are encoded against that.
			return this.router.createUrlTree([], {
				relativeTo: this.route,
				queryParams: {[PanelMapLocation.PARAMS.layers]: this.codec.encode(MapTopicCatalog.layers(this.topic))},
				queryParamsHandling: 'merge',
			});
		}
		const version = this.versionManager.activeVersion();
		return version === null ? null : this.router.createUrlTree(['/', this.versionManager.urlSlug(version), 'map', this.topic.slug]);
	}

}
