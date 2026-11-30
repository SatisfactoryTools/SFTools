/** Generation is kept apart from draw: the augmenters' percentage only applies to the generation side. */
export class LpPowerTerms
{

	private readonly generation: [number, string][] = [];
	private readonly draw: string[] = [];

	public addGeneration(coefficient: number, variable: string): void
	{
		this.generation.push([coefficient, variable]);
	}

	public addDraw(term: string): void
	{
		this.draw.push(term);
	}

	public isEmpty(): boolean
	{
		return this.generation.length === 0 && this.draw.length === 0;
	}

	public lines(generationMultiplier: number): string[]
	{
		return [
			...this.generation.map(([coefficient, variable]) => '+ ' + (coefficient * generationMultiplier) + ' ' + variable),
			...this.draw,
		];
	}

}
