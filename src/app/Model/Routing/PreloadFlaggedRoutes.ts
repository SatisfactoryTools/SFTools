import {Injectable} from '@angular/core';
import {PreloadingStrategy, Route} from '@angular/router';
import {Observable, of} from 'rxjs';

/** Routes with `data: {preload: true}` download in the background once a page is shown, so opening them later doesn't wait for their code. */
@Injectable({providedIn: 'root'})
export class PreloadFlaggedRoutes implements PreloadingStrategy
{

	public preload(route: Route, load: () => Observable<unknown>): Observable<unknown>
	{
		return route.data?.['preload'] === true ? load() : of(null);
	}

}
