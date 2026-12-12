import {Component, ChangeDetectionStrategy, Input, computed, signal} from '@angular/core';
import {TitleCasePipe} from '@angular/common';
import {CodexEntityLinkComponent} from '@src/Components/Codex/CodexEntityLinkComponent';
import {CodexMakeButtonComponent} from '@src/Components/Codex/CodexMakeButtonComponent';
import {CodexMapLinkComponent} from '@src/Components/Codex/CodexMapLinkComponent';
import {CodexMapTopics} from '@src/Components/Codex/CodexMapTopics';
import {CodexRecipeCompareComponent} from '@src/Components/Codex/CodexRecipeCompareComponent';
import {ItemForm} from '@src/Model/API/Schema/Data/Parts/ItemForm';
import {MapTopic} from '@src/Model/Map/MapTopic';
import {CodexBuildingListComponent} from '@src/Components/Codex/CodexBuildingListComponent';
import {CodexNotFoundComponent} from '@src/Components/Codex/CodexNotFoundComponent';
import {CodexDetailHeaderComponent} from '@src/Components/Codex/CodexDetailHeaderComponent';
import {CodexRecipeListComponent} from '@src/Components/Codex/CodexRecipeListComponent';
import {CodexSchematicListComponent} from '@src/Components/Codex/CodexSchematicListComponent';
import {CodexSectionComponent} from '@src/Components/Codex/CodexSectionComponent';
import {Building} from '@src/Model/Data/Entities/Building';
import {Item} from '@src/Model/Data/Entities/Item';
import {Recipe} from '@src/Model/Data/Entities/Recipe';
import {Schematic} from '@src/Model/Data/Entities/Schematic';
import {VersionManager} from '@src/Model/Data/VersionManager';

@Component({
	selector: 'codex-item-detail',
	templateUrl: './CodexItemDetailComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [
		CodexEntityLinkComponent,
		CodexMakeButtonComponent,
		CodexMapLinkComponent,
		CodexRecipeCompareComponent,
		CodexNotFoundComponent,
		CodexBuildingListComponent,
		CodexDetailHeaderComponent,
		CodexRecipeListComponent,
		CodexSchematicListComponent,
		CodexSectionComponent,
		TitleCasePipe,
	],
})
export class CodexItemDetailComponent
{

	// The water extractor's data names no resource: it pumps from any water surface.
	private static readonly WATER_EXTRACTOR = 'Desc_WaterPump_C';
	private static readonly WATER = 'Desc_Water_C';

	protected readonly itemClassNameSignal = signal<string | null>(null);

	@Input({required: true})
	public set itemClassName(value: string)
	{
		this.itemClassNameSignal.set(value);
	}

	protected readonly item = computed<Item | null>(() => {
		const className = this.itemClassNameSignal();
		if (className === null) {
			return null;
		}
		return this.versionManager.activeItem(className);
	});

	protected readonly producedBy = computed<Recipe[]>(() =>
		this.forItem(className => this.versionManager.activeVersionData()?.getRecipesProducingItem(className)),
	);

	protected readonly usedInRecipes = computed<Recipe[]>(() =>
		this.forItem(className => this.versionManager.activeVersionData()?.getRecipesUsingItem(className)),
	);

	protected readonly usedForBuildings = computed<Building[]>(() =>
		this.forItem(className => this.versionManager.activeVersionData()?.getBuildingsCostingItem(className)),
	);

	protected readonly usedForSchematics = computed<Schematic[]>(() =>
		this.forItem(className => this.versionManager.activeVersionData()?.getSchematicsCostingItem(className)),
	);

	/** Recipes a machine makes: hand-only recipes have nothing to compare. */
	protected readonly comparable = computed<Recipe[]>(() => this.producedBy().filter(recipe => recipe.producedIn.length > 0 && !recipe.inBuildGun));

	private readonly comparingSignal = signal(false);
	protected readonly comparing = this.comparingSignal.asReadonly();

	protected readonly mapTopic = computed<MapTopic | null>(() => {
		const className = this.itemClassNameSignal();
		return className !== null ? CodexMapTopics.forItem(className) : null;
	});

	protected readonly extractors = computed<Building[]>(() => {
		const item = this.item();
		const data = this.versionManager.activeVersionData();
		if (item === null || data === null) {
			return [];
		}
		const isResource = data.resources.includes(item.className);
		return data.buildings.filter(building => {
			if (building.className === CodexItemDetailComponent.WATER_EXTRACTOR) {
				return item.className === CodexItemDetailComponent.WATER;
			}
			if (building.miningRatePerCycle <= 0) {
				return false;
			}
			return building.allowedResources.length > 0
				? building.allowedResources.some(resource => resource.className === item.className)
				: isResource && building.allowedResourceForms.includes(item.form);
		});
	});

	protected readonly makeable = computed<boolean>(() => {
		const item = this.item();
		const data = this.versionManager.activeVersionData();
		return item !== null && data !== null
			&& (data.resources.includes(item.className) || data.getAutomatableItems().some(candidate => candidate.className === item.className));
	});

	public constructor(private readonly versionManager: VersionManager)
	{
	}

	protected extractVerb(item: Item): string
	{
		return item.form === ItemForm.Solid ? 'Mined with' : 'Extracted with';
	}

	protected toggleCompare(): void
	{
		this.comparingSignal.update(value => !value);
	}

	private forItem<T>(lookup: (className: string) => T[] | undefined): T[]
	{
		const className = this.itemClassNameSignal();
		return className !== null ? (lookup(className) ?? []) : [];
	}

}
