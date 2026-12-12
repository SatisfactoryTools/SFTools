import {faCheck, faCircleCheck, faLock, faTriangleExclamation} from '@fortawesome/free-solid-svg-icons';
import {FaSvgMarkup} from '@src/Model/FaSvgMarkup';

export class CanvasIcons
{

	public static readonly DONE = FaSvgMarkup.dataUri(faCircleCheck, '#4caf50');
	public static readonly BADGE_LOCK = FaSvgMarkup.dataUri(faLock, '#e8b64c');
	public static readonly BADGE_DONE = FaSvgMarkup.dataUri(faCheck, '#5cc560');
	public static readonly BADGE_WARNING = FaSvgMarkup.dataUri(faTriangleExclamation, '#f08a68');

}
