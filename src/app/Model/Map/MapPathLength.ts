export class MapPathLength
{

	/** World length from the first point up to each point. */
	public static cumulative(points: ReadonlyArray<readonly [number, number]>): number[]
	{
		let total = 0;
		return points.map(([x, y], index) => {
			if (index > 0) {
				const [px, py] = points[index - 1];
				total += Math.hypot(x - px, y - py);
			}
			return total;
		});
	}

}
