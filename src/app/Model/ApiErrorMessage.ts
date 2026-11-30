export class ApiErrorMessage
{

	public static of(error: unknown, fallback: string): string
	{
		const body = (error as {error?: {detail?: unknown; error?: unknown} | null} | null)?.error;
		if (typeof body?.detail === 'string' && body.detail !== '') {
			return body.detail;
		}
		if (typeof body?.error === 'string' && body.error !== '') {
			return body.error;
		}
		return fallback;
	}

}
