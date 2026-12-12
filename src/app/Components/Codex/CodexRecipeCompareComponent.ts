import {Component, ChangeDetectionStrategy, Input, computed, signal} from '@angular/core';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {faSort, faSortDown, faSortUp} from '@fortawesome/free-solid-svg-icons';
import {AppTooltipDirective} from '@src/Components/Common/AppTooltipDirective';
import {GameIconComponent} from '@src/Components/Common/GameIconComponent';
import {CodexCompareRow} from '@src/Components/Codex/CodexCompareRow';
import {CodexEntityLinkComponent} from '@src/Components/Codex/CodexEntityLinkComponent';
import {CodexItemAmountTileComponent} from '@src/Components/Codex/CodexItemAmountTileComponent';
import {CodexLinkDirective} from '@src/Components/Codex/CodexLinkDirective';
import {CodexPlanRequests} from '@src/Components/Codex/CodexPlanRequests';
import {Recipe} from '@src/Model/Data/Entities/Recipe';
import {Formulas} from '@src/Model/Planner/Formulas';
import {RateFormatter} from '@src/Model/RateFormatter';

/** Alternates side by side for one step: plain arithmetic on the recipes, no calculation. */
@Component({
	selector: 'codex-recipe-compare',
	templateUrl: './CodexRecipeCompareComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [AppTooltipDirective, CodexEntityLinkComponent, CodexItemAmountTileComponent, CodexLinkDirective, FaIconComponent, GameIconComponent],
	styles: `
		.sort-btn {
			border: 0;
			background: transparent;
			color: inherit;
			padding: 0;
			font: inherit;
			white-space: nowrap;
		}
		.io-stack {
			display: flex;
			flex-direction: column;
			align-items: flex-start;
			row-gap: 0.2rem;
		}
		a.machine-link:not(.btn) {
			display: inline-flex;
			align-items: center;
			gap: 0.3rem;
			text-decoration: none;
			color: inherit;
		}
		/* Body-coloured with a dotted underline: recipe tables are mostly links, and all-orange rows were noisy. */
		a.machine-link:not(.btn) .machine-name {
			text-decoration: underline dotted rgba(255, 255, 255, 0.35);
			text-underline-offset: 3px;
		}
		a.machine-link:not(.btn):hover {
			color: var(--bs-link-color);
		}
		a.machine-link:not(.btn):hover .machine-name {
			text-decoration: underline;
		}
	`,
})
export class CodexRecipeCompareComponent
{

	private static readonly RATE = 10;

	public readonly faSort = faSort;
	public readonly faSortUp = faSortUp;
	public readonly faSortDown = faSortDown;

	private readonly itemSignal = signal('');
	private readonly recipesSignal = signal<Recipe[]>([]);
	private readonly sortSignal = signal<{key: 'name' | 'machines' | 'power'; ascending: boolean}>({key: 'machines', ascending: true});
	protected readonly sort = this.sortSignal.asReadonly();

	@Input({required: true})
	public set itemClassName(value: string)
	{
		this.itemSignal.set(value);
	}

	@Input({required: true})
	public set recipes(value: Recipe[])
	{
		this.recipesSignal.set(value);
	}

	protected readonly rate = CodexRecipeCompareComponent.RATE;

	protected readonly rows = computed<CodexCompareRow[]>(() => {
		const rows = this.recipesSignal()
			.map(recipe => this.row(recipe))
			.filter((row): row is CodexCompareRow => row !== null);
		const {key, ascending} = this.sortSignal();
		const direction = ascending ? 1 : -1;
		return rows.sort((a, b) => {
			const order = key === 'name'
				? a.recipe.name.localeCompare(b.recipe.name)
				: key === 'machines' ? a.machines - b.machines : a.power - b.power;
			return order * direction || a.recipe.name.localeCompare(b.recipe.name);
		});
	});

	protected readonly target = computed(() => this.requests.target());

	public constructor(
		protected readonly formatter: RateFormatter,
		private readonly requests: CodexPlanRequests,
	)
	{
	}

	protected sortBy(key: 'name' | 'machines' | 'power'): void
	{
		this.sortSignal.update(sort => ({key, ascending: sort.key === key ? !sort.ascending : true}));
	}

	protected sortIcon(key: string): typeof faSort
	{
		const sort = this.sortSignal();
		return sort.key !== key ? faSort : sort.ascending ? faSortUp : faSortDown;
	}

	protected ariaSort(key: string): string
	{
		const sort = this.sortSignal();
		return sort.key !== key ? 'none' : sort.ascending ? 'ascending' : 'descending';
	}

	protected canTry(recipe: Recipe): boolean
	{
		const target = this.target();
		return target !== null && this.requests.canUseRecipe(recipe, target.plan);
	}

	protected isOn(recipe: Recipe): boolean
	{
		const target = this.target();
		return target !== null && this.requests.isRecipeOn(recipe, target.plan);
	}

	protected tryTooltip(): string
	{
		const target = this.target();
		const name = target?.plan.name || 'your plan';
		return target?.open
			? `Turns this recipe on in "${name}". You can undo it.`
			: `Opens "${name}" and turns this recipe on there. You can undo it.`;
	}

	protected tryRecipe(recipe: Recipe): void
	{
		this.requests.useRecipe(recipe.className);
	}

	private row(recipe: Recipe): CodexCompareRow | null
	{
		const machine = recipe.producedIn[0];
		const product = recipe.products.find(entry => entry.item?.className === this.itemSignal());
		if (machine === undefined || product === undefined || product.amount <= 0) {
			return null;
		}
		const perItem = (amount: number): number => amount / product.amount;
		const machines = CodexRecipeCompareComponent.RATE / (Formulas.referenceCycles(recipe, machine) * product.amount);
		const draw = Formulas.basePowerDraw(recipe, machine);
		return {
			recipe,
			inputs: recipe.ingredients.filter(entry => entry.item).map(entry => ({...entry, amount: perItem(entry.amount)})),
			byproducts: recipe.products.filter(entry => entry.item && entry !== product).map(entry => ({...entry, amount: perItem(entry.amount)})),
			machine,
			machines,
			power: machines * draw.average,
			powerVaries: draw.isVariable(),
		};
	}

}
