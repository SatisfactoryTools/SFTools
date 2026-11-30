import {env} from '@env/env';

export class ApiUrl
{

	// Static files: a Bearer would only force a CORS preflight that Apache's folder config has to answer.
	private static readonly STATIC_PREFIXES = ['/data/', '/desktop/'];

	public static isApi(url: string): boolean
	{
		return url.startsWith(env.apiUrl);
	}

	public static relative(url: string): string
	{
		return ApiUrl.isApi(url) ? url.slice(env.apiUrl.length) : url;
	}

	public static isStaticFile(url: string): boolean
	{
		return ApiUrl.STATIC_PREFIXES.some(prefix => url.startsWith(env.apiUrl + prefix));
	}

}
