import {GraphEdge} from '@src/Model/Planner/Graph/GraphEdge';

export interface EdgeLabelDragHost
{

	modelEdge(cellId: string): GraphEdge | undefined;

	layoutFrozen(): boolean;

	selectEdge(cellId: string): void;

	commitLabelDistance(cellId: string, distance: number): void;

	/** The context menu listens for presses that the label drag keeps from reaching it. */
	closeContextMenu(): void;

	hideCornerPreview(): void;

	openInspector(): void;

}
