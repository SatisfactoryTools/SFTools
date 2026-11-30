import {DropKind} from '@src/Components/Planner/Panels/Plans/DropKind';

/** A tree row found under a finger, by its data-drop-id/data-drop-kind attributes. */
export interface DropRow
{
	readonly id: string;
	readonly kind: DropKind;
	readonly element: HTMLElement;
}
