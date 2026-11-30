import {IconDefinition} from '@fortawesome/free-solid-svg-icons';

export class FaSvgMarkup
{

	public static svg(icon: IconDefinition, size?: number, className?: string): string
	{
		const [width, height] = icon.icon;
		const classAttr = className === undefined ? '' : ` class="${className}"`;
		const sizeAttr = size === undefined ? '' : ` width="${size}" height="${size}"`;
		return `<svg${classAttr} viewBox="0 0 ${width} ${height}"${sizeAttr} aria-hidden="true">`
			+ FaSvgMarkup.paths(icon).map(d => `<path fill="currentColor" d="${d}"/>`).join('')
			+ '</svg>';
	}

	/** Standalone image (no currentColor to inherit), e.g. for x6 image attrs. */
	public static dataUri(icon: IconDefinition, color: string): string
	{
		const [width, height] = icon.icon;
		const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}"><path fill="${color}" d="${FaSvgMarkup.paths(icon).join(' ')}"/></svg>`;
		return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
	}

	private static paths(icon: IconDefinition): string[]
	{
		const path = icon.icon[4];
		return Array.isArray(path) ? path : [path];
	}

}
