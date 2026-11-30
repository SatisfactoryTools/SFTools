import {Injectable} from '@angular/core';
import {SessionAppStorage} from '@src/Model/Storage/SessionAppStorage';

@Injectable({providedIn: 'root'})
export class AuthReturnUrlService
{

	private static readonly STORAGE_KEY = 'sftools.auth.returnUrl';

	public constructor(private readonly storage: SessionAppStorage)
	{
	}

	public remember(url: string | null): void
	{
		this.storage.setItem(AuthReturnUrlService.STORAGE_KEY, AuthReturnUrlService.sanitize(url));
	}

	public consume(): string
	{
		const url = this.storage.getItem(AuthReturnUrlService.STORAGE_KEY);
		this.storage.removeItem(AuthReturnUrlService.STORAGE_KEY);
		return AuthReturnUrlService.sanitize(url);
	}

	public static sanitize(url: string | null): string
	{
		if (url === null || !url.startsWith('/') || url.startsWith('//') || url.startsWith('/auth/')) {
			return '/';
		}
		return url;
	}

}
