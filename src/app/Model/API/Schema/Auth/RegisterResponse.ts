import {TokenResponse} from '@src/Model/API/Schema/Auth/TokenResponse';

/** The tokens are missing from older API builds, which only created the account. */
export interface RegisterResponse extends Partial<TokenResponse>
{
	readonly message: string;
}
