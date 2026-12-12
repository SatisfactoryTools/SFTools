import {RecipeWhatIfOutcome} from '@src/Model/Planner/WhatIf/RecipeWhatIfOutcome';

export interface RecipeWhatIfResult
{

	readonly outcome: RecipeWhatIfOutcome;
	/** Formatted whole-plan differences, e.g. "+45 Iron Ore/min" or "+3 buildings". */
	readonly changes: string[];
	/** E.g. "Your goal (fewest raw resources) gets 8 % worse." */
	readonly goalText: string | null;
	/** The item that has no other way to be made, when one can be named. */
	readonly blockedItemName: string | null;

}
