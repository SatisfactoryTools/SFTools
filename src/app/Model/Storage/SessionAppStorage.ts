import {Injectable} from '@angular/core';
import {BrowserAppStorage} from '@src/Model/Storage/BrowserAppStorage';

/** Per-tab storage: gone when the tab closes, and the same in the browser and the desktop webview. */
@Injectable({providedIn: 'root'})
export class SessionAppStorage extends BrowserAppStorage
{

	public constructor()
	{
		super('sessionStorage');
	}

}
