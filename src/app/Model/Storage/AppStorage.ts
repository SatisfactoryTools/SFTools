/** Synchronous like localStorage because services read it in their constructors; the desktop files are read into memory before the app starts. */
export abstract class AppStorage
{

	public abstract getItem(key: string): string | null;

	public abstract setItem(key: string, value: string): void;

	public abstract removeItem(key: string): void;

	public abstract keys(prefix: string): string[];

	public getJson(key: string): unknown | null
	{
		const raw = this.getItem(key);
		if (raw === null) {
			return null;
		}
		try {
			return JSON.parse(raw);
		} catch {
			return null;
		}
	}

	public setJson(key: string, value: unknown): void
	{
		this.setItem(key, JSON.stringify(value));
	}

}
