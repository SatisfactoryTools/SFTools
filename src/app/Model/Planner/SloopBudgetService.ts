import {Injectable} from '@angular/core';
import {Graph} from '@src/Model/Planner/Graph/Graph';
import {RawGraphReader} from '@src/Model/Planner/Graph/RawGraphReader';

@Injectable({providedIn: 'root'})
export class SloopBudgetService
{

	public usedByLockedNodes(graph: Graph | null | undefined): number
	{
		return RawGraphReader.sloops(graph, true);
	}

	public remaining(maxSloops: number, graph: Graph | null | undefined): number
	{
		return Math.max(0, maxSloops - this.usedByLockedNodes(graph));
	}

}
