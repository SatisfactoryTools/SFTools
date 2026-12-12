import {Injectable} from '@angular/core';
import {HttpEvent, HttpHandler, HttpInterceptor, HttpRequest} from '@angular/common/http';
import {Observable, from} from 'rxjs';
import {switchMap} from 'rxjs/operators';
import {CompressedRequest} from '@src/Model/API/CompressedRequest';

/** Registered before RetryInterceptor, so a body is compressed once and every retry resends the same bytes. */
@Injectable()
export class RequestCompressionInterceptor implements HttpInterceptor
{

	// Below this the gzip header and the extra work outweigh the saving.
	private static readonly MIN_BYTES = 1024;

	public intercept(req: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>>
	{
		if (!CompressedRequest.isMarked(req) || req.body === null || typeof CompressionStream === 'undefined') {
			return next.handle(req);
		}

		const json = JSON.stringify(req.body);
		if (json.length < RequestCompressionInterceptor.MIN_BYTES) {
			return next.handle(req);
		}

		return from(this.gzip(json)).pipe(
			switchMap(body => next.handle(req.clone({
				body,
				setHeaders: {'Content-Type': 'application/json', 'Content-Encoding': 'gzip'},
			}))),
		);
	}

	private gzip(text: string): Promise<ArrayBuffer>
	{
		return new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
	}

}
