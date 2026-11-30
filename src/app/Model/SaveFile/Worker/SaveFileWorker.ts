/// <reference lib="webworker" />
import {SaveFileReader} from '@src/Model/SaveFile/Worker/SaveFileReader';
import type {SaveFileWorkerRequest} from '@src/Model/SaveFile/Worker/SaveFileWorkerRequest';

addEventListener('message', ({data}: MessageEvent<SaveFileWorkerRequest>) => {
	postMessage(SaveFileReader.read(data.fileName, data.buffer));
});
