import {Injectable} from '@angular/core';
import {HttpClient} from '@angular/common/http';
import {Observable} from 'rxjs';
import {env} from '@env/env';
import {AccountProfile} from '@src/Model/API/Schema/Account/AccountProfile';
import {SupporterProfileUpdate} from '@src/Model/API/Schema/Account/SupporterProfileUpdate';
import {TokenResponse} from '@src/Model/API/Schema/Auth/TokenResponse';

@Injectable({providedIn: 'root'})
export class AccountApiService
{

	private readonly base = `${env.apiUrl}/v1/account`;

	public constructor(private readonly http: HttpClient)
	{
	}

	public getProfile(): Observable<AccountProfile>
	{
		return this.http.get<AccountProfile>(this.base);
	}

	public updateDisplayName(displayName: string | null): Observable<AccountProfile>
	{
		return this.http.put<AccountProfile>(this.base, {displayName});
	}

	public updateSupporter(update: SupporterProfileUpdate): Observable<AccountProfile>
	{
		return this.http.put<AccountProfile>(`${this.base}/supporter`, update);
	}

	/** The answer holds new tokens for this device; every other session ends. */
	public changePassword(currentPassword: string, newPassword: string): Observable<TokenResponse>
	{
		return this.http.post<TokenResponse>(`${this.base}/password`, {currentPassword, newPassword});
	}

	public signOutEverywhere(): Observable<void>
	{
		return this.http.post<void>(`${this.base}/sign-out-everywhere`, {});
	}

	public deleteAccount(login: string): Observable<void>
	{
		return this.http.delete<void>(this.base, {body: {login}});
	}

}
