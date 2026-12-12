import {Component, ChangeDetectionStrategy, OnDestroy, effect} from '@angular/core';
import {CodexBrowserComponent} from '@src/Components/Codex/CodexBrowserComponent';
import {CodexSearchBoxComponent} from '@src/Components/Codex/CodexSearchBoxComponent';
import {CodexSearchResultsComponent} from '@src/Components/Codex/CodexSearchResultsComponent';
import {CodexSearchState} from '@src/Components/Codex/CodexSearchState';
import {CodexNavigation} from '@src/Components/Codex/CodexNavigation';
import {CodexSlugs} from '@src/Components/Codex/CodexSlugs';
import {PageCodexNavigation} from '@src/Components/Codex/PageCodexNavigation';
import {ModFilter} from '@src/Model/Mods/ModFilter';
import {PageModFilter} from '@src/Model/Mods/PageModFilter';
import {CodexMetaResolver} from '@src/Model/Meta/CodexMetaResolver';
import {PageMetaService} from '@src/Model/Meta/PageMetaService';

@Component({
	templateUrl: './CodexPageComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	providers: [{provide: CodexNavigation, useClass: PageCodexNavigation}, {provide: ModFilter, useClass: PageModFilter}, CodexSearchState],
	imports: [CodexBrowserComponent, CodexSearchBoxComponent, CodexSearchResultsComponent],
	styles: `
		:host {
			display: block;
			container-type: inline-size;
			container-name: panel;
		}
		.codex-page-search {
			max-width: 26rem;
		}
	`,
})
export class CodexPageComponent implements OnDestroy
{

	public constructor(public readonly search: CodexSearchState, navigation: CodexNavigation, codexMeta: CodexMetaResolver, slugs: CodexSlugs, private readonly pageMeta: PageMetaService)
	{
		effect(() => {
			const meta = codexMeta.resolve(slugs.toClassPath(navigation.path()));
			if (meta !== null) {
				pageMeta.set(meta);
			} else {
				pageMeta.clear();
			}
		});
	}

	public ngOnDestroy(): void
	{
		this.pageMeta.clear();
	}

}
