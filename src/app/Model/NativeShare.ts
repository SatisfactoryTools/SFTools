import {Injectable} from '@angular/core';
import {NativeShareResult} from '@src/Model/NativeShareResult';

/** The phone's own share sheet. Only on touch screens: desktop browsers that have one show a small system popup, which is less handy than a copied link. */
@Injectable({providedIn: 'root'})
export class NativeShare
{

	public available(): boolean
	{
		return typeof navigator.share === 'function' && matchMedia('(pointer: coarse)').matches;
	}

	/** Browsers open the sheet only inside a tap (Safari) or shortly after one (Chrome); a link that took longer to make has to go through the clipboard. */
	public canOpenNow(): boolean
	{
		return this.available() && navigator.userActivation?.isActive === true;
	}

	public share(url: string, title: string): Promise<NativeShareResult>
	{
		return navigator.share({url, title}).then(
			(): NativeShareResult => 'shared',
			(error: unknown): NativeShareResult => error instanceof DOMException && error.name === 'AbortError' ? 'cancelled' : 'failed',
		);
	}

}
