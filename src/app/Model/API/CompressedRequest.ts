import {HttpContext, HttpContextToken, HttpRequest} from '@angular/common/http';

/** Opt-in for requests whose JSON body can grow large (plans, settings): RequestCompressionInterceptor gzips them for slow uploads. */
export class CompressedRequest
{

	private static readonly TOKEN = new HttpContextToken<boolean>(() => false);

	public static context(): HttpContext
	{
		return new HttpContext().set(CompressedRequest.TOKEN, true);
	}

	public static isMarked(request: HttpRequest<unknown>): boolean
	{
		return request.context.get(CompressedRequest.TOKEN);
	}

}
