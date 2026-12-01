import {faBolt, faChartPie, faCoins, faCubes} from '@fortawesome/free-solid-svg-icons';
import {ResultsTabDefinition} from '@src/Components/Planner/Panels/Results/ResultsTabDefinition';

export class ResultsTabDefinitions
{

	/** The tab ids double as the old panel ids, so saved help links like panel:power still land on the right tab. */
	public static readonly ALL: readonly ResultsTabDefinition[] = [
		{id: 'summary', label: 'Summary', icon: faChartPie, helpTopic: 'panel.overview', hotkey: null},
		{id: 'power', label: 'Power', icon: faBolt, helpTopic: 'panel.power', hotkey: 'panel.power'},
		{id: 'items', label: 'Items', icon: faCubes, helpTopic: 'panel.items', hotkey: 'panel.items'},
		{id: 'build-cost', label: 'Build cost', icon: faCoins, helpTopic: 'panel.build-cost', hotkey: 'panel.buildCost'},
	];

}
