/** The green tick on what the player already has: taken nodes and collected items stay readable, unlike dimmed ones. */
export class MapCheckBadge
{

	private static readonly FILL = '#3a9a52';

	public static svg(cx: number, cy: number, radius: number): string
	{
		const s = radius / 5;
		const tick = `M${cx - 2.3 * s} ${cy + 0.1 * s} L${cx - 0.6 * s} ${cy + 1.8 * s} L${cx + 2.4 * s} ${cy - 1.6 * s}`;
		return `<circle cx="${cx}" cy="${cy}" r="${radius}" fill="${MapCheckBadge.FILL}" stroke="#111" stroke-width="${1.2 * s}"/>`
			+ `<path d="${tick}" fill="none" stroke="#fff" stroke-width="${1.4 * s}" stroke-linecap="round" stroke-linejoin="round"/>`;
	}

	public static draw(context: CanvasRenderingContext2D, cx: number, cy: number, radius: number): void
	{
		const s = radius / 5;
		context.save();
		context.beginPath();
		context.arc(cx, cy, radius, 0, Math.PI * 2);
		context.fillStyle = MapCheckBadge.FILL;
		context.fill();
		context.lineWidth = 1.2 * s;
		context.strokeStyle = '#111';
		context.stroke();
		context.beginPath();
		context.moveTo(cx - 2.3 * s, cy + 0.1 * s);
		context.lineTo(cx - 0.6 * s, cy + 1.8 * s);
		context.lineTo(cx + 2.4 * s, cy - 1.6 * s);
		context.lineWidth = 1.4 * s;
		context.lineCap = 'round';
		context.lineJoin = 'round';
		context.strokeStyle = '#fff';
		context.stroke();
		context.restore();
	}

}
