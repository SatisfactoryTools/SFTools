export interface CodexEntry
{
	link: string;
	icons: (string | null)[];
	name: string;
	mod: string | null;
	/** The list's filter chip this entry belongs to. */
	category?: string;
}
