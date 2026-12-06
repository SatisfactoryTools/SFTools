import {Component, ChangeDetectionStrategy, Input} from '@angular/core';
import {CommunityLinks} from '@src/Model/CommunityLinks';

@Component({
	selector: 'server-status-link',
	templateUrl: './ServerStatusLinkComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
})
export class ServerStatusLinkComponent
{

	public readonly url = CommunityLinks.STATUS.url;

	@Input() public label = 'server status';
	@Input() public alert = false;

}
