import {faCircleCheck, faLock, faTriangleExclamation} from '@fortawesome/free-solid-svg-icons';
import {FaSvgMarkup} from '@src/Model/FaSvgMarkup';

export class CanvasIcons
{

	public static readonly LOCK = FaSvgMarkup.dataUri(faLock, '#c9962e');
	public static readonly DONE = FaSvgMarkup.dataUri(faCircleCheck, '#4caf50');
	public static readonly WARNING = FaSvgMarkup.dataUri(faTriangleExclamation, '#e58a72');

}
