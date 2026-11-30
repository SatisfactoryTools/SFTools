import {Injectable, signal} from '@angular/core';

/** The photo tiles are AVIF, which older Safari (and so older macOS webviews) cannot show; those keep the drawn map. */
@Injectable({providedIn: 'root'})
export class MapPhotoSupport
{

	private static readonly PROBE = 'data:image/avif;base64,AAAAIGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZk1BMUIAAADybWV0YQAAAAAAAAAoaGRscgAAAAAAAAAAcGljdAAAAAAAAAAAAAAAAGxpYmF2aWYAAAAADnBpdG0AAAAAAAEAAAAeaWxvYwAAAABEAAABAAEAAAABAAABGgAAABoAAAAoaWluZgAAAAAAAQAAABppbmZlAgAAAAABAABhdjAxQ29sb3IAAAAAamlwcnAAAABLaXBjbwAAABRpc3BlAAAAAAAAAAEAAAABAAAAEHBpeGkAAAAAAwgICAAAAAxhdjFDgQAMAAAAABNjb2xybmNseAABAA0AAYAAAAAXaXBtYQAAAAAAAAABAAEEAQKDBAAAACJtZGF0EgAKCBgABggIaAwgMgwYAAooooQAALATS9g=';

	private readonly supportedSignal = signal<boolean | null>(null);

	/** Null until the probe image has decoded or failed. */
	public readonly supported = this.supportedSignal.asReadonly();

	public constructor()
	{
		const image = new Image();
		image.onload = () => this.supportedSignal.set(image.naturalWidth > 0);
		image.onerror = () => this.supportedSignal.set(false);
		image.src = MapPhotoSupport.PROBE;
	}

}
