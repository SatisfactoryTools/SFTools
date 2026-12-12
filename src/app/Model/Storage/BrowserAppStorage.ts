import {AppStorage} from '@src/Model/Storage/AppStorage';

export class BrowserAppStorage extends AppStorage
{

	private static readonly PROBE_KEY = 'sftools.storageProbe';

	private readonly storage: Storage | null;

	/** Values the browser refused to store: the app keeps working on them for this page load. */
	private readonly memory = new Map<string, string>();

	public constructor(area: 'localStorage' | 'sessionStorage' = 'localStorage')
	{
		super();
		this.storage = this.open(area);
		if (area === 'localStorage' && this.storage !== null) {
			window.addEventListener('storage', event => {
				if (event.storageArea === this.storage && event.key !== null && !this.memory.has(event.key)) {
					this.reportExternalChange(event.key);
				}
			});
		}
	}

	public getItem(key: string): string | null
	{
		const kept = this.memory.get(key);
		if (kept !== undefined || this.storage === null) {
			return kept ?? null;
		}
		try {
			return this.storage.getItem(key);
		} catch {
			return null;
		}
	}

	public setItem(key: string, value: string): void
	{
		if (this.storage === null) {
			this.memory.set(key, value);
			return;
		}
		try {
			this.storage.setItem(key, value);
			this.memory.delete(key);
		} catch {
			this.memory.set(key, value);
			this.reportProblem('full');
		}
	}

	public removeItem(key: string): void
	{
		this.memory.delete(key);
		if (this.storage === null) {
			return;
		}
		try {
			this.storage.removeItem(key);
		} catch {
			// Nothing to keep: the key is gone from memory already.
		}
	}

	public keys(prefix: string): string[]
	{
		const keys = new Set([...this.memory.keys()].filter(key => key.startsWith(prefix)));
		if (this.storage !== null) {
			try {
				for (let i = 0; i < this.storage.length; i++) {
					const key = this.storage.key(i);
					if (key !== null && key.startsWith(prefix)) {
						keys.add(key);
					}
				}
			} catch {
				// Only the values held in memory are left.
			}
		}
		return [...keys];
	}

	public override hasUnsavedValues(): boolean
	{
		return this.memory.size > 0;
	}

	// Blocked site data (Firefox's cookie setting, some privacy modes) makes every storage access throw a SecurityError; a full storage only fails the writes.
	private open(area: 'localStorage' | 'sessionStorage'): Storage | null
	{
		let storage: Storage;
		try {
			storage = window[area];
			storage.getItem(BrowserAppStorage.PROBE_KEY);
		} catch {
			this.reportProblem('blocked');
			return null;
		}
		try {
			storage.setItem(BrowserAppStorage.PROBE_KEY, '1');
			storage.removeItem(BrowserAppStorage.PROBE_KEY);
		} catch {
			this.reportProblem('full');
		}
		return storage;
	}

}
