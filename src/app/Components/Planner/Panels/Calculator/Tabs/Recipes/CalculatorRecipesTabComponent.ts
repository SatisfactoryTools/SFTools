import {Component, ChangeDetectionStrategy} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {faChevronRight, faFlagCheckered, faRecycle} from '@fortawesome/free-solid-svg-icons';
import {AppTooltipDirective} from '@src/Components/Common/AppTooltipDirective';
import {CollapsedSectionsService} from '@src/Components/Common/CollapsedSectionsService';
import {CollapsibleSections} from '@src/Components/Common/CollapsibleSections';
import {CollapsibleCardComponent} from '@src/Components/Common/CollapsibleCardComponent';
import {InfoNoteComponent} from '@src/Components/Common/InfoNoteComponent';
import {ModFilterComponent} from '@src/Components/Mods/ModFilterComponent';
import {ModLabelComponent} from '@src/Components/Mods/ModLabelComponent';
import {GameIconComponent} from '@src/Components/Common/GameIconComponent';
import {Data} from '@src/Model/Data/Data';
import {Recipe} from '@src/Model/Data/Entities/Recipe';
import {VersionManager} from '@src/Model/Data/VersionManager';
import {ModFilter} from '@src/Model/Mods/ModFilter';
import {ProgressDialogRequests} from '@src/Components/Planner/Panels/Calculator/ProgressDialogRequests';
import {EnabledRecipesResolver} from '@src/Model/Planner/EnabledRecipesResolver';
import {PlanManager} from '@src/Model/Planner/PlanManager';
import {ResourceConversionRecipeResolver} from '@src/Model/Planner/ResourceConversionRecipeResolver';
import {RateFormatter} from '@src/Model/RateFormatter';
import {TextMatcher} from '@src/Model/Search/TextMatcher';
import {Plural} from '@src/Model/Plural';

@Component({
	selector: 'calculator-recipes-tab',
	templateUrl: './CalculatorRecipesTabComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	styles: [`
		.recipe-columns {
			display: grid;
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: 0.5rem;
			align-items: start;
		}
		@container panel (max-width: 900px) {
			.recipe-columns { grid-template-columns: minmax(0, 1fr); }
		}
	`],
	providers: [ModFilter],
	imports: [
		FaIconComponent,
		FormsModule,
		GameIconComponent,
		AppTooltipDirective,
		InfoNoteComponent,
		CollapsibleCardComponent,
		ModFilterComponent,
		ModLabelComponent,
	],
})
export class CalculatorRecipesTabComponent
{

	public readonly faChevronRight = faChevronRight;
	public readonly faRecycle = faRecycle;
	public readonly faFlagCheckered = faFlagCheckered;

	public filter = '';
	public readonly foldState: CollapsibleSections;

	public constructor(
		private readonly planManager: PlanManager,
		private readonly versionManager: VersionManager,
		private readonly resolver: EnabledRecipesResolver,
		private readonly conversions: ResourceConversionRecipeResolver,
		public readonly rateFormatter: RateFormatter,
		private readonly matcher: TextMatcher,
		public readonly modFilter: ModFilter,
		collapsedSections: CollapsedSectionsService,
		private readonly progressDialog: ProgressDialogRequests,
	)
	{
		this.foldState = new CollapsibleSections(collapsedSections, 'recipes');
	}

	public openProgress(): void
	{
		this.progressDialog.open('tier');
	}

	public get alternateRecipes(): Recipe[]
	{
		return this.filterAndRank(this.machineRecipes().filter(recipe => recipe.alternate));
	}

	public get standardRecipes(): Recipe[]
	{
		return this.filterAndRank(this.machineRecipes().filter(recipe => !recipe.alternate));
	}

	public get disabledStandardCount(): number
	{
		// Conversion recipes have their own switch in the card header, so they do not count as hidden changes.
		const conversions = new Set(this.conversionRecipes.map(recipe => recipe.className));
		return this.machineRecipes().filter(recipe => !recipe.alternate && !conversions.has(recipe.className) && !this.isEnabled(recipe)).length;
	}

	/** Usually all on, so the list starts closed unless some are off or a search is looking through it. */
	public get standardOpenByDefault(): boolean
	{
		return this.disabledStandardCount > 0 || this.matcher.normalize(this.filter) !== '';
	}

	public get conversionRecipes(): Recipe[]
	{
		const data = this.data();
		return data ? this.conversions.resolve(data) : [];
	}

	public get conversionsAllDisabled(): boolean
	{
		const enabled = this.enabledSet();
		return enabled !== null && this.conversionRecipes.every(recipe => !enabled.has(recipe.className));
	}

	public get conversionTooltip(): string
	{
		const count = this.conversionRecipes.length;
		return `${Plural.count(count, 'Converter recipe')} that turn one raw resource into another`;
	}

	public toggleConversions(): void
	{
		this.setAll(this.conversionRecipes, this.conversionsAllDisabled);
	}

	public displayName(recipe: Recipe): string
	{
		return recipe.name.replace(/^Alternate: /, '');
	}

	public isEnabled(recipe: Recipe): boolean
	{
		return this.enabledSet()?.has(recipe.className) ?? false;
	}

	public isMachineDisabled(recipe: Recipe): boolean
	{
		const settings = this.planManager.activeSettings();
		return settings !== null && this.resolver.isDisabledByMachine(recipe, settings);
	}

	public machineDisabledTitle(recipe: Recipe): string
	{
		if (!this.isMachineDisabled(recipe)) {
			return '';
		}
		const names = recipe.producedIn.map(building => building.name);
		return `Cannot be used. ${names.join(', ')} ${names.length > 1 ? 'are' : 'is'} disabled in the Machines tab.`;
	}

	public toggle(recipe: Recipe): void
	{
		const enabled = this.enabledSet();
		if (!enabled) return;
		enabled.has(recipe.className) ? enabled.delete(recipe.className) : enabled.add(recipe.className);
		this.persist(enabled);
	}

	public setAll(recipes: Recipe[], value: boolean): void
	{
		const enabled = this.enabledSet();
		if (!enabled) return;
		recipes.forEach(recipe => value ? enabled.add(recipe.className) : enabled.delete(recipe.className));
		this.persist(enabled);
	}

	private machineRecipes(): Recipe[]
	{
		const data = this.data();
		if (!data) return [];
		return data.getRecipesForMachines()
			.filter(recipe => this.modFilter.matches(recipe.mod))
			.sort((a, b) => this.displayName(a).localeCompare(this.displayName(b)));
	}

	private filterAndRank(recipes: Recipe[]): Recipe[]
	{
		const query = this.filter;
		if (this.matcher.normalize(query) === '') return recipes;

		// Product-name hits rank below every recipe-name hit.
		return this.matcher.rankBy(recipes, recipe => {
			const byName = this.matcher.score(query, this.displayName(recipe));
			if (byName !== null) return byName;
			const byProduct = recipe.products
				.map(product => this.matcher.score(query, product.item.name))
				.filter((score): score is number => score !== null);
			return byProduct.length > 0 ? Math.max(...byProduct) - TextMatcher.SCORE_NAME_EXACT : null;
		});
	}

	private enabledSet(): Set<string> | null
	{
		const settings = this.planManager.activeSettings();
		const data = this.data();
		if (!settings || !data) return null;
		return this.resolver.resolve(settings, data);
	}

	private persist(enabled: Set<string>): void
	{
		this.planManager.patchActiveSettings({enabledRecipes: [...enabled].sort()});
	}

	private data(): Data | null
	{
		return this.versionManager.activeVersionData();
	}

}
