export class LpItemRows
{

	private readonly rows = new Map<string, string[]>();

	public add(className: string, term: string): void
	{
		const row = this.rows.get(className);
		if (row) {
			row.push(term);
		} else {
			this.rows.set(className, [term]);
		}
	}

	/** Without a row an item's own variables float free and the LP "produces" it out of nothing. */
	public ensure(className: string): void
	{
		if (!this.rows.has(className)) {
			this.rows.set(className, []);
		}
	}

	public entries(): IterableIterator<[string, string[]]>
	{
		return this.rows.entries();
	}

}
