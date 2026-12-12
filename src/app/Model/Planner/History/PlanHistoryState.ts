import {Graph} from '@src/Model/Planner/Graph/Graph';
import {PlanInput} from '@src/Model/Planner/PlanInput';
import {PlanMetadata} from '@src/Model/Planner/PlanMetadata';
import {PlanSettings} from '@src/Model/Planner/PlanSettings';
import {ProductionRequest} from '@src/Model/Planner/ProductionRequest';

/** A settled plan, frozen as JSON: the canvas edits graphs in place, so object references would drift. */
export interface PlanHistoryState
{

	readonly planId: string;
	readonly requests: ProductionRequest[];
	readonly inputs: PlanInput[];
	readonly settings: PlanSettings;
	readonly metadata: PlanMetadata;
	readonly graphJson: string | null;
	readonly subplansJson: string;

	/** What counts as a change: request, inputs, settings and graph, without node positions. */
	readonly key: string;

	/** Raw graph JSON, for describing what changed. */
	readonly graph: Graph | null;

}
