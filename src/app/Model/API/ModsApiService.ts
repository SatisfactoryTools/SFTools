import {Injectable} from '@angular/core';
import {HttpClient} from '@angular/common/http';
import {Observable} from 'rxjs';
import {map} from 'rxjs/operators';
import {env} from '@env/env';
import {Mod} from '@src/Model/API/Schema/Mods/Mod';
import {ModVersion} from '@src/Model/API/Schema/Mods/ModVersion';
import {CompressedRequest} from '@src/Model/API/CompressedRequest';

@Injectable({providedIn: 'root'})
export class ModsApiService
{

	private readonly base = `${env.apiUrl}/v1/mods`;

	public constructor(private readonly http: HttpClient)
	{
	}

	public listMods(): Observable<Mod[]>
	{
		return this.http.get<unknown>(this.base).pipe(map(body => this.parseModList(body)));
	}

	public getMod(id: string): Observable<Mod>
	{
		return this.http.get<Mod>(`${this.base}/${id}`);
	}

	public createMod(name: string): Observable<Mod>
	{
		return this.http.post<Mod>(this.base, {name});
	}

	public updateMod(id: string, fields: {name?: string}): Observable<Mod>
	{
		return this.http.put<Mod>(`${this.base}/${id}`, fields);
	}

	public deleteMod(id: string): Observable<void>
	{
		return this.http.delete<void>(`${this.base}/${id}`);
	}

	public createModVersion(modId: string, name: string, data: object | null): Observable<ModVersion>
	{
		return this.http.post<ModVersion>(`${this.base}/${modId}/versions`, {name, data}, {context: CompressedRequest.context()});
	}

	public updateModVersion(modId: string, versionId: string, fields: {name?: string; data?: object | null}): Observable<ModVersion>
	{
		return this.http.put<ModVersion>(`${this.base}/${modId}/versions/${versionId}`, fields, {context: CompressedRequest.context()});
	}

	public deleteModVersion(modId: string, versionId: string): Observable<void>
	{
		return this.http.delete<void>(`${this.base}/${modId}/versions/${versionId}`);
	}

	/** The file is regenerated in place, so the timestamp parameter defeats caching. */
	public getModVersionData(versionId: string): Observable<unknown>
	{
		return this.http.get<unknown>(`${env.apiUrl}/data/mods/${versionId}.json`, {params: {t: Date.now().toString()}});
	}

	private parseModList(body: unknown): Mod[]
	{
		if (!Array.isArray(body)) {
			throw new Error('The mod list response is not a list.');
		}
		return body as Mod[];
	}

}
