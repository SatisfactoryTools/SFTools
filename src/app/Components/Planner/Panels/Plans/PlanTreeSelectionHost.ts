import {PlanTreeEntry} from '@src/Components/Planner/Panels/Plans/PlanTreeEntry';

/** Implemented by PlannerPlansComponent; an interface breaks the import cycle with the menu class. */
export interface PlanTreeSelectionHost
{
	openMoveTo(entries: readonly PlanTreeEntry[], title: string): void;
	deleteEntries(entries: readonly PlanTreeEntry[]): Promise<void>;
	clearSelection(): void;
}
