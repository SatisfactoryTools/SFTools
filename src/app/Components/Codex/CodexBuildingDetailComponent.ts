import {Component, ChangeDetectionStrategy, Input, computed, signal} from '@angular/core';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {faChevronRight} from '@fortawesome/free-solid-svg-icons';
import {CodexEntityLinkComponent} from '@src/Components/Codex/CodexEntityLinkComponent';
import {CodexItemAmountListComponent} from '@src/Components/Codex/CodexItemAmountListComponent';
import {CodexNotFoundComponent} from '@src/Components/Codex/CodexNotFoundComponent';
import {CodexDetailHeaderComponent} from '@src/Components/Codex/CodexDetailHeaderComponent';
import {CodexRecipeListComponent} from '@src/Components/Codex/CodexRecipeListComponent';
import {CodexSchematicListComponent} from '@src/Components/Codex/CodexSchematicListComponent';
import {CodexSectionComponent} from '@src/Components/Codex/CodexSectionComponent';
import {Building} from '@src/Model/Data/Entities/Building';
import {ItemAmount} from '@src/Model/Data/Entities/Parts/ItemAmount';
import {Recipe} from '@src/Model/Data/Entities/Recipe';
import {Schematic} from '@src/Model/Data/Entities/Schematic';
import {VersionManager} from '@src/Model/Data/VersionManager';
import {Formulas} from '@src/Model/Planner/Formulas';
import {RateFormatter} from '@src/Model/RateFormatter';

@Component({
	selector: 'codex-building-detail',
	templateUrl: './CodexBuildingDetailComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [
		CodexNotFoundComponent,
		CodexDetailHeaderComponent,
		CodexEntityLinkComponent,
		CodexItemAmountListComponent,
		CodexRecipeListComponent,
		CodexSchematicListComponent,
		CodexSectionComponent,
		FaIconComponent,
	],
})
export class CodexBuildingDetailComponent
{

	// Game rule, not in the data: every overclockable machine has three shard slots (see Formulas.CLOCK_PER_SHARD).
	private static readonly SHARD_SLOTS = 3;

	public readonly faChevronRight = faChevronRight;

	protected readonly buildingClassNameSignal = signal<string | null>(null);

	@Input({required: true})
	public set buildingClassName(value: string)
	{
		this.buildingClassNameSignal.set(value);
	}

	protected readonly building = computed<Building | null>(() => {
		const className = this.buildingClassNameSignal();
		if (className === null) {
			return null;
		}
		return this.versionManager.activeVersionData()?.searchBuildingByClassName(className) ?? null;
	});

	protected readonly buildCost = computed<ItemAmount[]>(() => {
		const className = this.buildingClassNameSignal();
		if (className === null) {
			return [];
		}
		return this.versionManager.activeVersionData()?.searchBuildRecipeForBuilding(className)?.ingredients ?? [];
	});

	protected readonly unlockedBy = computed<Schematic[]>(() => {
		const className = this.buildingClassNameSignal();
		if (className === null) {
			return [];
		}
		return this.versionManager.activeVersionData()?.getSchematicsUnlockingBuilding(className) ?? [];
	});

	protected readonly recipes = computed<Recipe[]>(() => {
		const className = this.buildingClassNameSignal();
		if (className === null) {
			return [];
		}
		return this.versionManager.activeVersionData()?.getRecipesForBuilding(className) ?? [];
	});

	protected readonly variablePowerRange = computed<string | null>(() => {
		const building = this.building();
		if (building === null) {
			return null;
		}
		const bands = this.recipes()
			.filter(recipe => Formulas.usesVariablePower(recipe, building))
			.map(recipe => Formulas.variablePowerBand(recipe));
		if (bands.length === 0) {
			return null;
		}
		return this.formatter.powerRange(
			Math.min(...bands.map(band => band.min)),
			Math.max(...bands.map(band => band.max)),
		);
	});

	protected overclockRange(building: Building): string
	{
		const min = building.minOverclock * 100;
		const max = building.maxOverclock * 100 + CodexBuildingDetailComponent.SHARD_SLOTS * Formulas.CLOCK_PER_SHARD;
		return `${this.formatter.clock(min)}% – ${this.formatter.clock(max)}%`;
	}

	public constructor(
		private readonly versionManager: VersionManager,
		protected readonly formatter: RateFormatter,
	)
	{
	}

}
