/// <reference lib="webworker" />
import {SaveFileReader} from '@src/Model/SaveFile/Worker/SaveFileReader';
import type {SaveFileWorkerProgress} from '@src/Model/SaveFile/Worker/SaveFileWorkerProgress';
import type {SaveFileWorkerRequest} from '@src/Model/SaveFile/Worker/SaveFileWorkerRequest';

addEventListener('message', ({data}: MessageEvent<SaveFileWorkerRequest>) => {
	// The parser reports very often; a message per whole percent is plenty for a progress bar.
	let reported = -1;
	postMessage(SaveFileReader.read(data.fileName, data.buffer, progress => {
		const percent = Math.floor(progress * 100);
		if (percent > reported) {
			reported = percent;
			postMessage({progress} satisfies SaveFileWorkerProgress);
		}
	}));
});
