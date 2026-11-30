import {Injectable} from '@angular/core';

/** Map images come from the API's domain: without CORS a canvas they are drawn on could not be read back. */
@Injectable({providedIn: 'root'})
export class CrossOriginImageLoader
{

	/** Null when the image fails to load: a missing tile only leaves a gap. */
	public load(url: string): Promise<HTMLImageElement | null>
	{
		return new Promise(resolve => {
			const image = new Image();
			image.crossOrigin = 'anonymous';
			image.onload = () => resolve(image);
			image.onerror = () => resolve(null);
			image.src = url;
		});
	}

}
