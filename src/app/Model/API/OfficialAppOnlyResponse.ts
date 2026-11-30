import {HttpErrorResponse} from '@angular/common/http';

/** The hosted API's answer to a page served from an origin other than the official app's (a fork that kept the official API URL). */
export class OfficialAppOnlyResponse
{

	private static readonly REASON = 'officialAppOnly';

	public static matches(error: unknown): boolean
	{
		if (!(error instanceof HttpErrorResponse) || error.status !== 403) {
			return false;
		}
		const body: unknown = typeof error.error === 'string' ? OfficialAppOnlyResponse.parse(error.error) : error.error;
		return typeof body === 'object' && body !== null && (body as {reason?: unknown}).reason === OfficialAppOnlyResponse.REASON;
	}

	/** Requests made with responseType 'text' get the body unparsed. */
	private static parse(text: string): unknown
	{
		try {
			return JSON.parse(text);
		} catch {
			return null;
		}
	}

}
