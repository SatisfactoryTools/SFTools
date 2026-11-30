import {faBolt, faBook, faChartPie, faCircleQuestion, faCoins, faCrosshairs, faCubes, faFolderTree, faGear, faListCheck, faMap} from '@fortawesome/free-solid-svg-icons';
import {PanelDefinition} from '@src/Components/Planner/Panel/PanelDefinition';
import {CalculatorComponent} from '@src/Components/Planner/Panels/Calculator/CalculatorComponent';
import {PlannerBuildCostComponent} from '@src/Components/Planner/Panels/BuildCost/PlannerBuildCostComponent';
import {PlannerCodexComponent} from '@src/Components/Planner/Panels/Codex/PlannerCodexComponent';
import {PlannerHelpComponent} from '@src/Components/Planner/Panels/Help/PlannerHelpComponent';
import {PlannerInspectorComponent} from '@src/Components/Planner/Panels/Inspector/PlannerInspectorComponent';
import {PlannerItemsComponent} from '@src/Components/Planner/Panels/Items/PlannerItemsComponent';
import {PlannerMapComponent} from '@src/Components/Planner/Panels/Map/PlannerMapComponent';
import {PlannerOverviewComponent} from '@src/Components/Planner/Panels/Overview/PlannerOverviewComponent';
import {PlannerPlansComponent} from '@src/Components/Planner/Panels/Plans/PlannerPlansComponent';
import {PlannerPowerComponent} from '@src/Components/Planner/Panels/Power/PlannerPowerComponent';
import {PlannerSettingsComponent} from '@src/Components/Planner/Panels/Settings/PlannerSettingsComponent';

/** Every panel the planner offers, in rail order. */
export class PlannerPanelCatalog
{

	public static readonly PANELS: readonly PanelDefinition[] = [
		{
			id: 'plans',
			helpTopic: 'panel.plans',
			hotkey: 'panel.plans',
			label: 'Plans',
			icon: faFolderTree,
			component: PlannerPlansComponent,
			defaultSide: 'left',
			openByDefault: true,
		},
		{
			id: 'calculator',
			helpTopic: 'panel.calculator',
			hotkey: 'panel.calculator',
			label: 'Production request',
			icon: faListCheck,
			component: CalculatorComponent,
			defaultSide: 'top',
			openByDefault: true,
		},
		{
			id: 'overview',
			helpTopic: 'panel.overview',
			hotkey: 'panel.overview',
			label: 'Overview',
			icon: faChartPie,
			component: PlannerOverviewComponent,
			defaultSide: 'right',
		},
		{
			id: 'inspector',
			helpTopic: 'panel.inspector',
			hotkey: 'panel.inspector',
			label: 'Inspector',
			icon: faCrosshairs,
			component: PlannerInspectorComponent,
			defaultSide: 'right',
		},
		{
			id: 'power',
			helpTopic: 'panel.power',
			hotkey: 'panel.power',
			label: 'Power',
			icon: faBolt,
			component: PlannerPowerComponent,
			defaultSide: 'right',
		},
		{
			id: 'items',
			helpTopic: 'panel.items',
			hotkey: 'panel.items',
			label: 'Items',
			icon: faCubes,
			component: PlannerItemsComponent,
			defaultSide: 'right',
		},
		{
			id: 'build-cost',
			helpTopic: 'panel.build-cost',
			hotkey: 'panel.buildCost',
			label: 'Build cost',
			icon: faCoins,
			component: PlannerBuildCostComponent,
			defaultSide: 'right',
		},
		{
			id: 'settings',
			helpTopic: 'panel.settings',
			hotkey: 'panel.plannerSettings',
			label: 'Planner settings',
			icon: faGear,
			component: PlannerSettingsComponent,
			defaultSide: 'right',
		},
		{
			id: 'codex',
			helpTopic: 'panel.codex',
			hotkey: 'panel.codex',
			label: 'Codex',
			icon: faBook,
			component: PlannerCodexComponent,
			defaultSide: 'right',
			defaultFloating: true,
			defaultFloatWidth: 500,
			defaultFloatHeight: 400,
		},
		{
			id: 'help',
			helpTopic: 'panel.help',
			hotkey: 'panel.help',
			label: 'Help',
			icon: faCircleQuestion,
			component: PlannerHelpComponent,
			defaultSide: 'right',
			defaultFloating: true,
			defaultFloatWidth: 500,
			defaultFloatHeight: 400,
		},
		{
			id: 'map',
			helpTopic: 'panel.map',
			hotkey: 'panel.map',
			label: 'Map',
			icon: faMap,
			component: PlannerMapComponent,
			defaultSide: 'right',
			defaultFloating: true,
			defaultFloatWidth: 640,
			defaultFloatHeight: 480,
		},
	];

}
