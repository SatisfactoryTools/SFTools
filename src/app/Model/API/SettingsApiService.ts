import {Injectable} from '@angular/core';
import {HttpClient} from '@angular/common/http';
import {Observable} from 'rxjs';
import {env} from '@env/env';
import {RevisionedDocumentApi} from '@src/Model/API/RevisionedDocumentApi';
import {RevisionedDocumentSchema} from '@src/Model/API/Schema/RevisionedDocumentSchema';
import {CompressedRequest} from '@src/Model/API/CompressedRequest';

@Injectable({providedIn: 'root'})
export class SettingsApiService implements RevisionedDocumentApi
{

	public constructor(private readonly http: HttpClient)
	{
	}

	public get(): Observable<RevisionedDocumentSchema>
	{
		return this.http.get<RevisionedDocumentSchema>(this.base());
	}

	public save(data: string, revision: number): Observable<RevisionedDocumentSchema>
	{
		return this.http.put<RevisionedDocumentSchema>(this.base(), {data, revision}, {context: CompressedRequest.context()});
	}

	private base(): string
	{
		return `${env.apiUrl}/v1/settings`;
	}

}
