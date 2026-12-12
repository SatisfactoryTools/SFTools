import {Injectable} from '@angular/core';
import {Observable} from 'rxjs';
import {SaveFileContents} from '@src/Model/SaveFile/SaveFileContents';
import {SaveFileHeader} from '@src/Model/SaveFile/SaveFileHeader';
import {SaveFileWorkerProgress} from '@src/Model/SaveFile/Worker/SaveFileWorkerProgress';
import {SaveFileWorkerRequest} from '@src/Model/SaveFile/Worker/SaveFileWorkerRequest';
import {SaveFileWorkerResponse} from '@src/Model/SaveFile/Worker/SaveFileWorkerResponse';

/** Saves are tens of MB and the parser is synchronous, so each parse gets its own worker: unsubscribing terminates it and completion frees the memory. */
@Injectable({providedIn: 'root'})
export class SaveFileService
{

	private static readonly PARSE_TIMEOUT_MS = 120_000;

	/** Null when the file cannot be a save. */
	public async readHeader(file: File): Promise<SaveFileHeader | null>
	{
		if (file.size < 12) {
			return null;
		}
		const view = new DataView(await file.slice(0, 12).arrayBuffer());
		const header = {headerType: view.getInt32(0, true), saveVersion: view.getInt32(4, true), buildVersion: view.getInt32(8, true)};
		// Any other file gives numbers too: only ones a save could hold are kept.
		const plausible = header.headerType >= 0 && header.headerType < 100 && header.saveVersion >= 0 && header.saveVersion < 1000
			&& header.buildVersion >= 0 && header.buildVersion < 100_000_000;
		return plausible ? header : null;
	}

	/** `onProgress` gets 0 to 1 while the file is read. */
	public parse(file: File, onProgress: (progress: number) => void = () => undefined): Observable<SaveFileContents>
	{
		return new Observable<SaveFileContents>(subscriber => {
			const worker = new Worker(
				new URL('./Worker/SaveFileWorker', import.meta.url),
				{type: 'module'},
			);
			const timeoutId = setTimeout(() => {
				subscriber.error(new Error(`Reading the save file took too long (${Math.round(SaveFileService.PARSE_TIMEOUT_MS / 1000)} s) and was stopped.`));
			}, SaveFileService.PARSE_TIMEOUT_MS);

			worker.addEventListener('message', ({data}: MessageEvent<SaveFileWorkerResponse | SaveFileWorkerProgress>) => {
				if ('progress' in data) {
					onProgress(data.progress);
					return;
				}
				if (data.error !== null) {
					subscriber.error(new Error(data.error));
					return;
				}
				subscriber.next(data.contents!);
				subscriber.complete();
			});
			worker.addEventListener('error', (event: ErrorEvent) => {
				console.error('[SaveFileWorker] Worker crashed:', event.message, event);
				subscriber.error(new Error('Reading the save file failed unexpectedly.'));
			});

			file.arrayBuffer().then(
				buffer => worker.postMessage({fileName: file.name, buffer} satisfies SaveFileWorkerRequest, [buffer]),
				() => subscriber.error(new Error('The selected file could not be read.')),
			);

			return () => {
				clearTimeout(timeoutId);
				worker.terminate();
			};
		});
	}

}
