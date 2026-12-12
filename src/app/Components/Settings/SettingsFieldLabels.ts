import {CalculatorTab} from '@src/Components/Planner/Panels/Calculator/CalculatorTab';
import {CalculatorTabDefinitions} from '@src/Components/Planner/Panels/Calculator/CalculatorTabDefinitions';
import {SettingsFieldLabel} from '@src/Components/Settings/SettingsFieldLabel';
import {AccountSettings} from '@src/Model/Settings/AccountSettings';
import {GraphSettings} from '@src/Model/Settings/GraphSettings';
import {NodeColors} from '@src/Model/Settings/NodeColors';
import {NumberSettings} from '@src/Model/Settings/NumberSettings';
import {MapSettings} from '@src/Model/Settings/MapSettings';
import {PlanDefaultsSettings} from '@src/Model/Settings/PlanDefaultsSettings';
import {PlannerSettings} from '@src/Model/Settings/PlannerSettings';

/** Labels the settings conflict dialog shows for each settings field. */
export class SettingsFieldLabels
{

	// Typed as Record<keyof …> on purpose: adding a settings field without a
	// label here is a compile error, so the dialog can never silently skip one.
	public static readonly NUMBERS: Record<keyof NumberSettings, SettingsFieldLabel> = {
		decimalSeparator: {label: 'Decimal separator', format: SettingsFieldLabels.choice({dot: 'Dot (1234.5)', comma: 'Comma (1234,5)'})},
		itemAmountPrecision: {label: 'Decimal places for item amounts', format: SettingsFieldLabels.decimals},
		clockSpeedPrecision: {label: 'Decimal places for clock speeds', format: SettingsFieldLabels.decimals},
		machineCountPrecision: {label: 'Decimal places for machine counts', format: SettingsFieldLabels.decimals},
		powerDisplay: {label: 'Power display', format: SettingsFieldLabels.choice({scaled: 'Bigger units (MW/GW/TW)', mw: 'Megawatts only'})},
		showFluidUnit: {label: 'Show fluid m³ unit', format: SettingsFieldLabels.yesNo},
	};

	public static readonly GRAPH: Record<Exclude<keyof GraphSettings, 'nodeAccentColors' | 'nodeColorsVersion'>, SettingsFieldLabel> = {
		sloopGlow: {label: 'Sloop glow', format: SettingsFieldLabels.yesNo},
		simplifyWhenZoomedOut: {label: 'Simplify the graph when zoomed out', format: SettingsFieldLabels.yesNo},
		showEdgeItemIcons: {label: 'Item icons on connections', format: SettingsFieldLabels.yesNo},
		showEdgeLabelBoxes: {label: 'Box behind connection labels', format: SettingsFieldLabels.yesNo},
		edgeColor: {label: 'Connection colour', format: value => String(value)},
		edgeLabelBoxBorder: {label: 'Connection label box outline', format: value => value === null ? 'Same as connection' : String(value)},
		edgeLabelBoxFill: {label: 'Connection label box fill', format: value => String(value)},
		edgeWidth: {label: 'Connection line thickness', format: value => `${value} px`},
		edgeArrowSize: {label: 'Connection arrow size', format: value => `${value} px`},
		autoDoneConnections: {label: 'Mark connections done along with their nodes', format: SettingsFieldLabels.yesNo},
		showNodeItemIcons: {label: 'Item icons on nodes', format: SettingsFieldLabels.yesNo},
		showNodeBuildingIcons: {label: 'Building icons on nodes', format: SettingsFieldLabels.yesNo},
		showSubplanItemIcons: {label: 'Input/output icons on subplans', format: SettingsFieldLabels.yesNo},
		showSloopCornerIcon: {label: 'Sloop icon in node corner', format: SettingsFieldLabels.yesNo},
		machineDisplay: {
			label: 'Machine count display',
			format: SettingsFieldLabels.choice({
				'total-and-groups': 'Machine total and groups',
				'decimal': 'Decimal machine count',
				'percent': 'Total clock percentage',
				'groups-only': 'Machine groups only',
			}),
		},
		nodeScale: {label: 'Node size', format: SettingsFieldLabels.percent},
		edgeScale: {label: 'Connection label size', format: SettingsFieldLabels.percent},
		nodeFillAmount: {label: 'Node fill strength', format: SettingsFieldLabels.percent},
	};

	public static readonly PLANNER: Record<keyof PlannerSettings, SettingsFieldLabel> = {
		unmakeableItems: {
			label: 'Items the plan cannot produce',
			format: SettingsFieldLabels.choice({show: 'Show all', strike: 'Cross out', hide: 'Hide'}),
		},
		railSize: {
			label: 'Action bar size',
			format: SettingsFieldLabels.choice({tiny: 'Tiny', small: 'Small', normal: 'Normal', large: 'Large', huge: 'Huge'}),
		},
		tabBadges: {label: 'Counts on the production request tabs', format: SettingsFieldLabels.yesNo},
		tabLabels: {
			label: 'Production request tab labels',
			format: SettingsFieldLabels.choice({auto: 'Fit to width', icons: 'Icons only', labels: 'Always labels'}),
		},
		groupTabs: {label: 'Less-used production request tabs under More', format: SettingsFieldLabels.yesNo},
		moreTabs: {
			label: 'Tabs listed under More',
			format: value => (value as CalculatorTab[]).map(tab => CalculatorTabDefinitions.labelOf(tab)).join(', ') || 'None',
		},
		helpButtons: {label: 'Help buttons next to settings and tools', format: SettingsFieldLabels.yesNo},
		modLabels: {label: 'Mod labels on recipes, items and buildings', format: SettingsFieldLabels.yesNo},
		supporterHearts: {label: 'Hearts on plans shared by supporters', format: SettingsFieldLabels.yesNo},
		shareLink: {label: 'What Share sends', format: SettingsFieldLabels.choice({snapshot: 'A snapshot', live: 'The plan itself', ask: 'Ask each time'})},
		keepShareWindowOpen: {label: 'Keep the share window open', format: SettingsFieldLabels.yesNo},
	};

	public static readonly MAP: Record<keyof MapSettings, SettingsFieldLabel> = {
		coordinates: {label: 'Map coordinates', format: SettingsFieldLabels.choice({game: 'As in the game', engine: 'Engine units'})},
		arachnophobia: {label: 'Arachnophobia mode', format: SettingsFieldLabels.yesNo},
	};

	public static readonly PLAN_DEFAULTS: Record<keyof PlanDefaultsSettings, SettingsFieldLabel> = {
		alternateRecipes: {label: 'Alternate recipes on by default', format: SettingsFieldLabels.yesNo},
		conversionRecipes: {label: 'Resource conversion recipes on by default', format: SettingsFieldLabels.yesNo},
		graphDirection: {label: 'Default graph direction', format: SettingsFieldLabels.choice({left: 'Left to right', down: 'Top to bottom', right: 'Right to left', up: 'Bottom to top'})},
		graphEdgeShape: {label: 'Default connection shape', format: SettingsFieldLabels.choice({multisegment: 'With corners', straight: 'Straight'})},
		graphNodeSpacing: {label: 'Default node spacing'},
		graphLayerSpacing: {label: 'Default layer spacing'},
		groupingMode: {
			label: 'Default machine grouping',
			format: SettingsFieldLabels.choice({
				'underclock-last': 'Underclock the last machine',
				'overclock-last': 'Overclock the last machine',
				'clock-equally': 'Same clock for all',
				'no-clocking': 'Whole machines only',
			}),
		},
	};

	public static readonly ACCOUNT: Record<keyof AccountSettings, SettingsFieldLabel> = {
		signInPrompts: {label: 'Sign-in reminders', format: SettingsFieldLabels.yesNo},
		errorReports: {label: 'Send error reports', format: SettingsFieldLabels.yesNo},
	};

	public static readonly NODE_COLORS: Record<keyof NodeColors, string> = {
		recipe: 'Recipe colour',
		generator: 'Generator colour',
		augmenter: 'Alien power augmenter colour',
		sink: 'Sink colour',
		mine: 'Resource colour',
		input: 'Input colour',
		product: 'Product colour',
		byproduct: 'Byproduct colour',
		subplan: 'Subplan colour',
	};

	public static yesNo(value: unknown): string
	{
		return value ? 'Yes' : 'No';
	}

	public static decimals(value: unknown): string
	{
		return `${value} decimals`;
	}

	public static percent(value: unknown): string
	{
		return `${Math.round(Number(value) * 100)}%`;
	}

	public static choice(labels: Record<string, string>): (value: unknown) => string
	{
		return value => labels[String(value)] ?? String(value);
	}

}
