import {Component, ChangeDetectionStrategy, EventEmitter, Input, Output} from '@angular/core';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {faPlugCircleXmark} from '@fortawesome/free-solid-svg-icons';
import {ServerStatusLinkComponent} from '@src/Components/Common/ServerStatusLinkComponent';
import {CommunityLinks} from '@src/Model/CommunityLinks';
import {AppPlatform} from '@src/Model/Desktop/AppPlatform';

@Component({
	selector: 'server-unreachable',
	templateUrl: './ServerUnreachableComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [FaIconComponent, ServerStatusLinkComponent],
	styles: `
		:host { display: block; }
		.unreachable {
			display: flex;
			gap: 1rem;
			padding: 1rem 1.25rem;
			color: #dfe5ec;
			background: #1b2834;
			border: 1px solid #a8503e;
			border-left-width: 4px;
		}
		.unreachable .icon { font-size: 1.5rem; color: #e8806a; }
		.unreachable h1, .unreachable h2 { font-size: 1.1rem; margin: 0 0 0.25rem; }
		.unreachable p { margin: 0 0 0.75rem; color: #c5d0db; }
		.unreachable .links { color: var(--sf-muted); }
		.unreachable .links a { color: #dfe5ec; }
	`,
})
export class ServerUnreachableComponent
{

	public readonly faPlugCircleXmark = faPlugCircleXmark;
	public readonly discordUrl = CommunityLinks.DISCORD.url;

	/** What could not load, for the first line, e.g. "the game versions". */
	@Input() public what: string | null = null;
	/** On a page of its own the message is the page title; inside another page it is a section. */
	@Input() public pageTitle = false;

	@Input() public retrying = false;

	@Output() public readonly retry = new EventEmitter<void>();

	public constructor(protected readonly platform: AppPlatform)
	{
	}

}
