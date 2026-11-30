export class Plural
{

	public static count(n: number, singular: string, plural?: string): string
	{
		return `${n} ${Plural.word(n, singular, plural)}`;
	}

	public static word(n: number, singular: string, plural?: string): string
	{
		return n === 1 ? singular : plural ?? `${singular}s`;
	}

}
