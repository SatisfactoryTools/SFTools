import {Injectable} from '@angular/core';
import {OAuthPendingFlow} from '@src/Model/Auth/OAuthPendingFlow';
import {SessionAppStorage} from '@src/Model/Storage/SessionAppStorage';

/**
 * Remembers the browser sign-in this tab started, so the callback page only completes that one: a callback
 * URL someone sent would otherwise sign the visitor into the sender's account (or link the visitor's provider to it).
 * With site data blocked the flow is only kept in memory, so the callback page refuses it.
 */
@Injectable({providedIn: 'root'})
export class OAuthFlowStore
{

	private static readonly STORAGE_KEY = 'sftools.auth.oauthFlow';

	public constructor(private readonly storage: SessionAppStorage)
	{
	}

	public remember(flow: OAuthPendingFlow): void
	{
		this.storage.setJson(OAuthFlowStore.STORAGE_KEY, flow);
	}

	public take(state: string, provider: string): OAuthPendingFlow | null
	{
		const flow = this.storage.getJson(OAuthFlowStore.STORAGE_KEY) as OAuthPendingFlow | null;
		this.storage.removeItem(OAuthFlowStore.STORAGE_KEY);
		return flow !== null && state !== '' && flow.state === state && flow.provider === provider ? flow : null;
	}

}
