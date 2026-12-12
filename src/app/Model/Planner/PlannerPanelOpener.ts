/** Opens codex and help pages in the planner's own panels. */
export interface PlannerPanelOpener
{
	/** A codex path with class names, e.g. `items/Desc_IronPlate_C`. */
	openCodex(path: string): void;

	/** A help path, `slug` or `slug#section`. */
	openHelp(path: string): void;
}
