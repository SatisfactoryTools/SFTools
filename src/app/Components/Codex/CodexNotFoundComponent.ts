import {Component, ChangeDetectionStrategy, Input, computed, signal} from '@angular/core';
import {RouterLink} from '@angular/router';
import {CodexDetailHeaderComponent} from '@src/Components/Codex/CodexDetailHeaderComponent';
import {CodexNavigation} from '@src/Components/Codex/CodexNavigation';
import {CodexSearchState} from '@src/Components/Codex/CodexSearchState';
import {PageCodexNavigation} from '@src/Components/Codex/PageCodexNavigation';
import {Version} from '@src/Model/API/Schema/Version';
import {VersionManager} from '@src/Model/Data/VersionManager';

/** A codex address that names nothing in this version: search for it, or look in another version. */
@Component({
	selector: 'codex-not-found',
	templateUrl: './CodexNotFoundComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [CodexDetailHeaderComponent, RouterLink],
})
export class CodexNotFoundComponent
{

	private static readonly LABELS: Record<string, [string, string]> = {
		items: ['Items', 'item'],
		recipes: ['Recipes', 'recipe'],
		buildings: ['Buildings', 'building'],
		schematics: ['Schematics', 'schematic'],
	};

	private static readonly MAX_VERSIONS = 6;

	private readonly segmentSignal = signal('');

	@Input({required: true}) public section = '';

	@Input({required: true})
	public set segment(value: string)
	{
		this.segmentSignal.set(value);
	}

	protected readonly searchText = computed(() =>
		this.segmentSignal()
			.replace(/^(Desc_|Recipe_|Schematic_|Research_|Build_)/, '')
			.replace(/_C$/, '')
			.replace(/[-_]+/g, ' ')
			.replace(/([a-z])([A-Z])/g, '$1 $2')
			.trim(),
	);

	protected readonly loaded = computed(() => this.versionManager.activeVersionData() !== null);

	protected readonly versionName = computed(() => this.versionManager.activeVersion()?.name ?? '');

	/** Only the standalone page switches versions: in the planner the codex belongs to the open plan's version. */
	protected readonly otherVersions = computed<Version[]>(() => {
		if (!(this.navigation instanceof PageCodexNavigation)) {
			return [];
		}
		const active = this.versionManager.activeVersion();
		return this.versionManager.versions()
			.filter(version => !version.custom && version.id !== active?.id)
			.slice(0, CodexNotFoundComponent.MAX_VERSIONS);
	});

	public constructor(
		private readonly versionManager: VersionManager,
		private readonly navigation: CodexNavigation,
		protected readonly search: CodexSearchState,
	)
	{
	}

	protected get backLabel(): string
	{
		return CodexNotFoundComponent.LABELS[this.section]?.[0] ?? 'Codex';
	}

	protected get noun(): string
	{
		return CodexNotFoundComponent.LABELS[this.section]?.[1] ?? 'page';
	}

	protected versionLink(version: Version): string[]
	{
		return ['/', this.versionManager.urlSlug(version), 'codex', this.section, this.segmentSignal()];
	}

	protected searchFor(): void
	{
		this.search.setQuery(this.searchText());
	}

}
