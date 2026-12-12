import {Component, computed, ChangeDetectionStrategy} from '@angular/core';
import {CodexCategories} from '@src/Components/Codex/CodexCategories';
import {CodexEntry} from '@src/Components/Codex/CodexEntry';
import {CodexEntryListComponent} from '@src/Components/Codex/CodexEntryListComponent';
import {VersionManager} from '@src/Model/Data/VersionManager';

@Component({
	selector: 'codex-schematics',
	changeDetection: ChangeDetectionStrategy.Eager,
	templateUrl: './CodexSchematicsComponent.html',
	imports: [CodexEntryListComponent],
})
export class CodexSchematicsComponent
{

	protected readonly filters = CodexCategories.SCHEMATICS;

	protected readonly entries = computed<CodexEntry[]>(() =>
		[...(this.versionManager.activeVersionData()?.schematics ?? [])]
			.sort((a, b) => a.name.localeCompare(b.name))
			.map(schematic => ({
				link: `schematics/${schematic.className}`,
				icons: [schematic.icon],
				name: schematic.name,
				mod: schematic.mod,
				category: CodexCategories.schematic(schematic),
			})),
	);

	public constructor(private readonly versionManager: VersionManager)
	{
	}

}
