import {Observable, of} from 'rxjs';
import {AppStorage} from '@src/Model/Storage/AppStorage';
import {DataBackend} from '@src/Model/Sync/DataBackend';

export class LocalStorageDataBackend<T> implements DataBackend<T>
{

	public constructor(
		private readonly storage: AppStorage,
		private readonly key: string,
	)
	{
	}

	public load(): Observable<T | null>
	{
		return of(this.storage.getJson(this.key) as T | null);
	}

	public save(data: T): Observable<void>
	{
		this.storage.setJson(this.key, data);
		return of(void 0);
	}

	public clear(): Observable<void>
	{
		this.storage.removeItem(this.key);
		return of(void 0);
	}

}
