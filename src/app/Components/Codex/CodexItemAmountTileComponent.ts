import {Component, ChangeDetectionStrategy, Input} from '@angular/core';
import {AppTooltipDirective} from '@src/Components/Common/AppTooltipDirective';
import {GameIconComponent} from '@src/Components/Common/GameIconComponent';
import {CodexLinkDirective} from '@src/Components/Codex/CodexLinkDirective';
import {ItemAmount} from '@src/Model/Data/Entities/Parts/ItemAmount';
import {RateFormatter} from '@src/Model/RateFormatter';

@Component({
	selector: 'codex-item-amount-tile',
	templateUrl: './CodexItemAmountTileComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [AppTooltipDirective, CodexLinkDirective, GameIconComponent],
	// display:contents lets the anchor join the parent's flex row; :not(.btn) out-ranks the theme's ".table a:not(.btn)" link styling inside tables.
	styles: `
		:host {
			display: contents;
		}
		a.io-tile:not(.btn) {
			display: inline-flex;
			flex-direction: column;
			align-items: center;
			text-decoration: none;
			color: inherit;
		}
		a.io-tile:not(.btn):hover .io-amount {
			text-decoration: underline;
		}
		.io-line {
			display: inline-flex;
			align-items: center;
			flex-wrap: wrap;
			column-gap: 0.35rem;
			min-width: 0;
		}
		a.io-link:not(.btn) {
			display: inline-flex;
			align-items: center;
			gap: 0.3rem;
			text-decoration: none;
			color: inherit;
			min-width: 0;
		}
		a.io-link:not(.btn) .io-amount {
			color: var(--bs-body-color);
		}
		/* Body-coloured with a dotted underline: recipe tables are mostly links, and all-orange rows were noisy. */
		a.io-link:not(.btn) .io-name {
			text-decoration: underline dotted rgba(255, 255, 255, 0.35);
			text-underline-offset: 3px;
		}
		a.io-link:not(.btn):hover {
			color: var(--bs-link-color);
		}
		a.io-link:not(.btn):hover .io-name {
			text-decoration: underline;
		}
	`,
})
export class CodexItemAmountTileComponent
{

	@Input({required: true}) public entry!: ItemAmount;
	@Input() public caption: string | null = null;
	/** Recipe tables: the item's name next to its icon, the rate after it. */
	@Input() public named = false;

	public constructor(protected readonly formatter: RateFormatter)
	{
	}

}
