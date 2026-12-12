import {Component, ChangeDetectionStrategy} from '@angular/core';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {faMagnifyingGlass, faXmark} from '@fortawesome/free-solid-svg-icons';
import {CodexSearchState} from '@src/Components/Codex/CodexSearchState';
import {SearchKeyNavigation} from '@src/Model/Search/SearchKeyNavigation';

@Component({
	selector: 'codex-search-box',
	templateUrl: './CodexSearchBoxComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [FaIconComponent],
	styles: `
		:host {
			display: block;
		}
		.search-icon {
			position: absolute;
			left: 0.6rem;
			top: 50%;
			transform: translateY(-50%);
			pointer-events: none;
			color: var(--sf-muted);
		}
		input {
			padding-left: 1.9rem;
		}
		input::-webkit-search-cancel-button {
			display: none;
		}
		.clear-btn {
			position: absolute;
			right: 0.15rem;
			top: 50%;
			transform: translateY(-50%);
			border: 0;
			background: transparent;
			color: var(--sf-muted);
			padding: 0 0.4rem;
			line-height: 1;
		}
		.clear-btn:hover {
			color: #fff;
		}
	`,
})
export class CodexSearchBoxComponent
{

	public readonly faMagnifyingGlass = faMagnifyingGlass;
	public readonly faXmark = faXmark;

	public constructor(public readonly state: CodexSearchState)
	{
	}

	protected onInput(event: Event): void
	{
		this.state.setQuery((event.target as HTMLInputElement).value);
	}

	protected onKeydown(event: KeyboardEvent): void
	{
		SearchKeyNavigation.handle(event, this.state);
		if (event.key === 'Escape') {
			this.state.clear();
		}
	}

}
