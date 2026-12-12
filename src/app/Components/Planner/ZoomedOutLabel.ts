import {ZoomedOutName} from '@src/Components/Planner/ZoomedOutName';

export interface ZoomedOutLabel
{

	readonly name: ZoomedOutName;

	/** Null when the count line does not fit under the name. */
	readonly count: ZoomedOutName | null;

	readonly nameY: number;

	readonly countY: number;

	/** How far the whole label may grow before it leaves the node. */
	readonly maxScale: number;

}
