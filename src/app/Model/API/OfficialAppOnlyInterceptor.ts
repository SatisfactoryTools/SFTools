import {Injectable} from '@angular/core';
import {HttpEvent, HttpHandler, HttpInterceptor, HttpRequest} from '@angular/common/http';
import {Observable, throwError} from 'rxjs';
import {catchError} from 'rxjs/operators';
import {OfficialAppOnlyResponse} from '@src/Model/API/OfficialAppOnlyResponse';
import {ServerStatusService} from '@src/Model/API/ServerStatusService';
import {ApiUrl} from '@src/Model/API/ApiUrl';

@Injectable()
export class OfficialAppOnlyInterceptor implements HttpInterceptor
{

	public constructor(private readonly serverStatus: ServerStatusService)
	{
	}

	public intercept(req: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>>
	{
		if (!ApiUrl.isApi(req.url)) {
			return next.handle(req);
		}
		return next.handle(req).pipe(
			catchError((err: unknown) => {
				if (OfficialAppOnlyResponse.matches(err)) {
					this.serverStatus.reportOfficialAppOnly();
				}
				return throwError(() => err);
			}),
		);
	}

}
