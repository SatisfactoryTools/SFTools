import {Component, ChangeDetectionStrategy, Input, computed, signal} from '@angular/core';
import {CodexBuildingListComponent} from '@src/Components/Codex/CodexBuildingListComponent';
import {CodexEntityLinkComponent} from '@src/Components/Codex/CodexEntityLinkComponent';
import {CodexItemAmountListComponent} from '@src/Components/Codex/CodexItemAmountListComponent';
import {CodexNotFoundComponent} from '@src/Components/Codex/CodexNotFoundComponent';
import {CodexDetailHeaderComponent} from '@src/Components/Codex/CodexDetailHeaderComponent';
import {CodexRecipeListComponent} from '@src/Components/Codex/CodexRecipeListComponent';
import {CodexSchematicListComponent} from '@src/Components/Codex/CodexSchematicListComponent';
import {CodexMapLinkComponent} from '@src/Components/Codex/CodexMapLinkComponent';
import {CodexMapTopics} from '@src/Components/Codex/CodexMapTopics';
import {CodexSectionComponent} from '@src/Components/Codex/CodexSectionComponent';
import {SchematicType} from '@src/Model/API/Schema/Data/Parts/SchematicType';
import {MapTopic} from '@src/Model/Map/MapTopic';
import {Building} from '@src/Model/Data/Entities/Building';
import {Recipe} from '@src/Model/Data/Entities/Recipe';
import {Schematic} from '@src/Model/Data/Entities/Schematic';
import {VersionManager} from '@src/Model/Data/VersionManager';
import {RateFormatter} from '@src/Model/RateFormatter';

@Component({
	selector: 'codex-schematic-detail',
	templateUrl: './CodexSchematicDetailComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [
		CodexMapLinkComponent,
		CodexNotFoundComponent,
		CodexBuildingListComponent,
		CodexDetailHeaderComponent,
		CodexEntityLinkComponent,
		CodexItemAmountListComponent,
		CodexRecipeListComponent,
		CodexSchematicListComponent,
		CodexSectionComponent,
	],
})
export class CodexSchematicDetailComponent
{

	protected readonly schematicClassNameSignal = signal<string | null>(null);

	@Input({required: true})
	public set schematicClassName(value: string)
	{
		this.schematicClassNameSignal.set(value);
	}

	protected readonly schematic = computed<Schematic | null>(() => {
		const className = this.schematicClassNameSignal();
		if (className === null) {
			return null;
		}
		return this.versionManager.activeVersionData()?.searchSchematicByClassName(className) ?? null;
	});

	protected readonly unlockedRecipes = computed<Recipe[]>(() =>
		this.unlockRecipes().filter(recipe => !recipe.inBuildGun),
	);

	protected readonly unlockedBuildings = computed<Building[]>(() => {
		const data = this.versionManager.activeVersionData();
		if (!data) {
			return [];
		}
		return this.unlockRecipes()
			.map(recipe => data.searchBuildingForBuildRecipe(recipe.className))
			.filter((building): building is Building => building !== undefined);
	});

	protected readonly unlockedSchematics = computed<Schematic[]>(() =>
		(this.schematic()?.unlock.schematics ?? []).filter(schematic => !!schematic),
	);

	protected readonly requiredSchematics = computed<Schematic[]>(() =>
		(this.schematic()?.dependency.schematics ?? []).filter(schematic => !!schematic),
	);

	protected readonly alternateType = SchematicType.Alternate;

	protected readonly hardDriveTopic = computed<MapTopic | null>(() => CodexMapTopics.hardDrives());

	protected readonly alternateSchematics = computed<Schematic[]>(() =>
		(this.versionManager.activeVersionData()?.schematics ?? [])
			.filter(schematic => schematic.type === SchematicType.Alternate)
			.sort((a, b) => a.name.localeCompare(b.name)),
	);

	protected isHardDrive(schematic: Schematic): boolean
	{
		return schematic.type === SchematicType.HardDrive;
	}

	protected typeLabel(type: SchematicType): string
	{
		switch (type) {
			case SchematicType.Custom: return 'Custom';
			case SchematicType.MAM: return 'MAM research';
			case SchematicType.Tutorial: return 'Tutorial';
			case SchematicType.HardDrive: return 'Hard drive';
			case SchematicType.Milestone: return 'Milestone';
			case SchematicType.Alternate: return 'Alternate';
			case SchematicType.AwesomeSink: return 'AWESOME Sink';
			case SchematicType.Customisation: return 'Customisation';
		}
	}

	public constructor(
		private readonly versionManager: VersionManager,
		protected readonly formatter: RateFormatter,
	)
	{
	}

	private unlockRecipes(): Recipe[]
	{
		// Hydration tolerates dangling references (mods) - skip them here.
		return (this.schematic()?.unlock.recipes ?? []).filter(recipe => !!recipe);
	}

}
