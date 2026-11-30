import {Injectable} from '@angular/core';
import {Observable} from 'rxjs';
import {map} from 'rxjs/operators';
import {OAuthApiService} from '@src/Model/API/OAuthApiService';
import {OAuthFlowStore} from '@src/Model/Auth/OAuthFlowStore';

/** A browser sign-in (or provider link) in this tab: the page leaves for the provider and comes back to the callback page. */
@Injectable({providedIn: 'root'})
export class OAuthRedirectFlow
{

	public constructor(
		private readonly oauthApi: OAuthApiService,
		private readonly flowStore: OAuthFlowStore,
	)
	{
	}

	public start(provider: string, link: boolean): Observable<void>
	{
		return this.oauthApi.start(provider, link).pipe(map(response => {
			this.flowStore.remember({state: response.state, provider, link});
			window.location.href = response.authorizationUrl;
		}));
	}

}
