import {Injectable} from '@angular/core';
import {AppStorage} from '@src/Model/Storage/AppStorage';

@Injectable({providedIn: 'root'})
export class LocalCustomVersionsService
{

	private static readonly STORAGE_KEY = 'sftools.customVersions';

	public constructor(private readonly storage: AppStorage)
	{
	}

	public list(): string[]
	{
		const parsed = this.storage.getJson(LocalCustomVersionsService.STORAGE_KEY);
		return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
	}

	public add(id: string): void
	{
		const ids = this.list();
		if (!ids.includes(id)) {
			this.store([...ids, id]);
		}
	}

	public remove(id: string): void
	{
		this.store(this.list().filter(candidate => candidate !== id));
	}

	private store(ids: string[]): void
	{
		this.storage.setJson(LocalCustomVersionsService.STORAGE_KEY, ids);
	}

}
