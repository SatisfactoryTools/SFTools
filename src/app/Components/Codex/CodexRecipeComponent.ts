import {Component, ChangeDetectionStrategy, Input} from '@angular/core';
import {GameIconComponent} from '@src/Components/Common/GameIconComponent';
import {CodexEntityLinkComponent} from '@src/Components/Codex/CodexEntityLinkComponent';
import {CodexItemAmountTileComponent} from '@src/Components/Codex/CodexItemAmountTileComponent';
import {CodexLinkDirective} from '@src/Components/Codex/CodexLinkDirective';
import {ItemAmount} from '@src/Model/Data/Entities/Parts/ItemAmount';
import {Recipe} from '@src/Model/Data/Entities/Recipe';
import {RateFormatter} from '@src/Model/RateFormatter';

@Component({
	selector: 'tr[codex-recipe]',
	templateUrl: './CodexRecipeComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [CodexEntityLinkComponent, CodexItemAmountTileComponent, CodexLinkDirective, GameIconComponent],
	// The :not(.btn) qualifiers out-rank the theme's ".table a:not(.btn)" underlined-link styling.
	styles: `
		.io-stack {
			display: flex;
			flex-direction: column;
			align-items: flex-start;
			row-gap: 0.2rem;
		}
		.io-line {
			display: inline-flex;
			align-items: center;
			flex-wrap: wrap;
			column-gap: 0.35rem;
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
		.arrow-cell {
			font-size: 1.25em;
		}
	`,
})
export class CodexRecipeComponent
{

	@Input({required: true}) public recipe!: Recipe;
	@Input() public showName = true;

	public constructor(protected readonly formatter: RateFormatter)
	{
	}

	protected perMinute(entry: ItemAmount): string
	{
		return this.formatter.rate(entry.amount * 60 / this.recipe.time, entry.item);
	}

	protected cyclesPerMinute(recipe: Recipe): string
	{
		return this.formatter.amount(60 / recipe.time);
	}

	protected handcraftPlaces(recipe: Recipe): string[]
	{
		const places: string[] = [];
		if (recipe.inCraftBench) {
			places.push('Craft Bench');
		}
		if (recipe.inEquipmentWorkshop) {
			places.push('Equipment Workshop');
		}
		return places;
	}

}
