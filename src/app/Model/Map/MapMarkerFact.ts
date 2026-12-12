/** A line of a marker's popup: what the plan's tools know about it. */
export interface MapMarkerFact
{
	readonly label: string;
	readonly value: string;
	readonly note: string | null;
}
