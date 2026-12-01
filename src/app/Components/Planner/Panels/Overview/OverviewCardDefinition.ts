import {OverviewCard} from '@src/Components/Planner/Panels/Overview/OverviewCard';
import {ResultsTab} from '@src/Components/Planner/Panels/Results/ResultsTab';

export interface OverviewCardDefinition
{
	readonly id: OverviewCard;
	readonly title: string;
	/** The Results tab with the full table, linked from the card header. */
	readonly details: ResultsTab | null;
	readonly defaultOpen: boolean;
}
