import {Injectable} from '@angular/core';
import {GraphLayoutDefaults} from '@src/Model/Planner/GraphLayoutDefaults';
import {GraphLayoutSettings} from '@src/Model/Planner/GraphLayoutSettings';

/** Values a plan does not store fall back to the built-in ones, never to the viewer's own plan defaults. */
@Injectable({providedIn: 'root'})
export class GraphLayoutResolver
{

	public resolve(settings: Partial<GraphLayoutSettings> | undefined): GraphLayoutSettings
	{
		return GraphLayoutDefaults.resolve(settings);
	}

}
