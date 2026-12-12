import {Component, computed, ChangeDetectionStrategy} from '@angular/core';
import {CodexCategories} from '@src/Components/Codex/CodexCategories';
import {CodexEntry} from '@src/Components/Codex/CodexEntry';
import {CodexEntryListComponent} from '@src/Components/Codex/CodexEntryListComponent';
import {VersionManager} from '@src/Model/Data/VersionManager';

@Component({
	selector: 'codex-buildings',
	changeDetection: ChangeDetectionStrategy.Eager,
	templateUrl: './CodexBuildingsComponent.html',
	imports: [CodexEntryListComponent],
})
export class CodexBuildingsComponent
{

	protected readonly filters = CodexCategories.BUILDINGS;

	protected readonly entries = computed<CodexEntry[]>(() => {
		const data = this.versionManager.activeVersionData();
		if (data === null) {
			return [];
		}
		const machines = CodexCategories.productionMachines(data);
		return [...data.buildings]
			.sort((a, b) => a.name.localeCompare(b.name))
			.map(building => ({
				link: `buildings/${building.className}`,
				icons: [building.icon],
				name: building.name,
				mod: building.mod,
				category: CodexCategories.building(building, machines),
			}));
	});

	public constructor(private readonly versionManager: VersionManager)
	{
	}

}
