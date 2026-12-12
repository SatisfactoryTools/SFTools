import {DesktopBridge} from '@src/Model/Desktop/DesktopBridge';
import {HotkeyAction} from '@src/Model/Hotkeys/HotkeyAction';
import {HotkeyDefinition} from '@src/Model/Hotkeys/HotkeyDefinition';
import {HotkeyGroup} from '@src/Model/Hotkeys/HotkeyGroup';

/** Keys are unique across the whole list on purpose, so the same key never does two things depending on focus. */
export class HotkeyCatalog
{

	public static readonly DEFINITIONS: HotkeyDefinition[] = [
		{action: 'graph.addNode', group: 'graph', label: 'Add node', hint: 'Opens in the middle of the canvas.', default: {key: 'a'}},
		{action: 'graph.createSubplan', group: 'graph', label: 'Create empty subplan', default: {key: 'a', shift: true}},
		{action: 'graph.inspectNode', group: 'graph', label: 'Inspect node or connection', default: {key: 'i'}},
		{action: 'graph.openSubplan', group: 'graph', label: 'Open subplan', default: {key: 'o'}},
		{action: 'graph.convertToSubplan', group: 'graph', label: 'Convert selection to subplan', default: {key: 'g'}},
		{action: 'graph.unpackSubplan', group: 'graph', label: 'Unpack subplan', hint: 'Moves its nodes into this plan and deletes the subplan.', default: {key: 'g', shift: true}},
		{action: 'graph.toggleLock', group: 'graph', label: 'Lock or unlock node', default: {key: 'l'}},
		{action: 'graph.toggleDone', group: 'graph', label: 'Mark as done or not done', default: {key: 'Enter'}},
		{action: 'graph.deleteNode', group: 'graph', label: 'Delete node or connection', default: {key: 'Delete'}},
		{action: 'graph.splitByInputs', group: 'graph', label: 'Split node by inputs', default: null},
		{action: 'graph.splitByOutputs', group: 'graph', label: 'Split node by outputs', default: null},
		{action: 'graph.splitByBoth', group: 'graph', label: 'Split node by inputs and outputs', default: null},
		{action: 'graph.mergeNodes', group: 'graph', label: 'Merge nodes', hint: 'Merges selected nodes with the same recipe or item into one.', default: null},
		{action: 'graph.shrinkToConnections', group: 'graph', label: 'Shrink node to connections', default: null},
		{action: 'graph.growToConnections', group: 'graph', label: 'Grow node to connections', default: null},
		{action: 'graph.disableItem', group: 'graph', label: "Disable the node's recipe or item", hint: 'The recipe, fuel, byproduct or resource, depending on the node.', default: null},
		{action: 'graph.disableMachine', group: 'graph', label: "Disable the node's machine", hint: 'The machine or generator, depending on the node.', default: null},
		{action: 'graph.removeItem', group: 'graph', label: 'Remove the product or input from the request', default: null},
		{action: 'graph.convertNodeType', group: 'graph', label: 'Convert node type', hint: 'Resource to input and back, byproduct to product and back.', default: null},
		{action: 'graph.findNode', group: 'graph', label: 'Find a node', hint: 'Press again to go to the next match.', keywords: 'search', default: {key: 'f', ctrl: true}},
		{action: 'graph.selectAll', group: 'graph', label: 'Select all nodes', default: {key: 'a', ctrl: true}},

		{action: 'planner.calculate', group: 'planner', label: 'Calculate the plan', default: {key: 'Enter', ctrl: true}},
		{action: 'planner.rearrange', group: 'planner', label: 'Rearrange the graph', default: {key: 'r'}},
		{action: 'planner.undo', group: 'planner', label: 'Undo', default: {key: 'z', ctrl: true}},
		{action: 'planner.redo', group: 'planner', label: 'Redo', default: {key: 'z', ctrl: true, shift: true}},
		{action: 'planner.redoAlt', group: 'planner', label: 'Redo (second key)', default: HotkeyCatalog.isMac() ? null : {key: 'y', ctrl: true}},
		{action: 'planner.cancel', group: 'planner', label: 'Cancel the calculation', hint: 'Escape also cancels while it is calculating.', default: null},
		{action: 'planner.zoomIn', group: 'planner', label: 'Zoom in', default: {key: '+', ctrl: true}},
		{action: 'planner.zoomOut', group: 'planner', label: 'Zoom out', default: {key: '-', ctrl: true}},
		{action: 'planner.zoomFit', group: 'planner', label: 'Fit the graph to the screen', default: {key: 'f'}},
		{action: 'planner.export', group: 'planner', label: 'Export the graph as an image', default: {key: 'e'}},
		{action: 'planner.lockLayout', group: 'planner', label: 'Freeze or unfreeze the layout', default: {key: 'l', shift: true}},

		{action: 'calculator.request', group: 'calculator', label: 'Goals', keywords: 'output request production', default: {key: '1'}},
		{action: 'calculator.resources', group: 'calculator', label: 'Resources', default: {key: '2'}},
		{action: 'calculator.recipes', group: 'calculator', label: 'Recipes', default: {key: '3'}},
		{action: 'calculator.machines', group: 'calculator', label: 'Machines', default: {key: '4'}},
		{action: 'calculator.input', group: 'calculator', label: 'Input', default: {key: '5'}},
		{action: 'calculator.byproducts', group: 'calculator', label: 'Byproducts', default: {key: '6'}},
		{action: 'calculator.power', group: 'calculator', label: 'Generators', keywords: 'power fuel', default: {key: '7'}},
		{action: 'calculator.sink', group: 'calculator', label: 'Sink', default: {key: '8'}},
		{action: 'calculator.sloops', group: 'calculator', label: 'Sloops', default: {key: '9'}},
		{action: 'calculator.overclocking', group: 'calculator', label: 'Overclocking', default: {key: '0'}},
		{action: 'calculator.optimisation', group: 'calculator', label: 'Optimisation', default: {key: '-'}},

		{action: 'panel.plans', group: 'panels', label: 'Plans', default: {key: '1', alt: true}},
		{action: 'panel.calculator', group: 'panels', label: 'Production request', default: {key: '2', alt: true}},
		{action: 'panel.overview', group: 'panels', label: 'Results', default: {key: '3', alt: true}},
		{action: 'panel.inspector', group: 'panels', label: 'Inspector', default: {key: '4', alt: true}},
		{action: 'panel.power', group: 'panels', label: 'Results: Power', default: {key: '5', alt: true}},
		{action: 'panel.items', group: 'panels', label: 'Results: Items', default: {key: '6', alt: true}},
		{action: 'panel.buildCost', group: 'panels', label: 'Results: Build cost', default: {key: '7', alt: true}},
		{action: 'panel.plannerSettings', group: 'panels', label: 'Layout options (Rearrange ▾)', default: {key: '8', alt: true}},
		{action: 'panel.codex', group: 'panels', label: 'Codex', default: {key: '9', alt: true}},
		{action: 'panel.help', group: 'panels', label: 'Help', default: {key: '0', alt: true}},
		{action: 'panel.map', group: 'panels', label: 'Map', default: {key: 'm', ctrl: true}},

		// Browsers keep Ctrl+N and Ctrl+Shift+N for new windows and never pass them to the page; the desktop app gets them.
		{action: 'plans.newPlan', group: 'plans', label: 'New plan', default: DesktopBridge.detected() ? {key: 'n', ctrl: true} : {key: 'n'}},
		{action: 'plans.newFolder', group: 'plans', label: 'New folder', default: DesktopBridge.detected() ? {key: 'n', ctrl: true, shift: true} : {key: 'n', shift: true}},
		{action: 'plans.rename', group: 'plans', label: 'Rename the open plan or folder', default: {key: 'F2'}},
		{action: 'plans.clone', group: 'plans', label: 'Clone the open plan or folder', default: {key: 'd', ctrl: true}},
		{action: 'plans.share', group: 'plans', label: 'Share the open plan or folder', default: {key: 's', ctrl: true, shift: true}},
		{action: 'plans.delete', group: 'plans', label: 'Delete the open plan or folder', default: {key: 'Delete', ctrl: true}},
		{action: 'plans.pickPlanIcon', group: 'plans', label: 'Pick an icon for the open plan', default: null},
		{action: 'plans.resetPlanIcon', group: 'plans', label: "Reset the open plan's icon", default: null},
		{action: 'plans.importFile', group: 'plans', label: 'Import plans from a file', default: {key: 'o', ctrl: true}},
		{action: 'plans.exportFile', group: 'plans', label: 'Export the open plan or folder to a file', hint: 'With nothing open, all plans are offered.', default: {key: 'e', ctrl: true}},
		{action: 'plans.importOldTools', group: 'plans', label: 'Import from the old Satisfactory Tools', default: {key: 'i', alt: true}},

		{action: 'app.search', group: 'app', label: 'Search', hint: 'Also finds pages, settings and actions.', keywords: 'command palette find', default: {key: 'k', ctrl: true}},
		{action: 'app.searchSlash', group: 'app', label: 'Search (second key)', default: {key: '/'}},
		{action: 'app.searchAlt', group: 'app', label: 'Search (third key)', default: {key: 'q', ctrl: true}},
		{action: 'app.shortcuts', group: 'app', label: 'Show keyboard shortcuts', keywords: 'hotkeys keys cheat sheet', default: {key: '?'}},
		{action: 'app.settings', group: 'app', label: 'Open settings', default: {key: ',', ctrl: true}},
		{action: 'app.home', group: 'app', label: 'Go to the start page', default: null},
		{action: 'app.back', group: 'app', label: 'Go back', hint: 'Follows the back link on the page, like "Back to planner".', default: {key: 'Escape'}},
	];

	private static isMac(): boolean
	{
		return typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
	}

	public static readonly GROUPS: {group: HotkeyGroup; label: string; description: string}[] = [
		{group: 'graph', label: 'Canvas', description: 'Act on the selected nodes.'},
		{group: 'planner', label: 'Plan', description: 'Calculating, undo and moving around the canvas.'},
		{group: 'calculator', label: 'Production request', description: 'Open a tab of the production request panel.'},
		{group: 'panels', label: 'Panels', description: 'Open a panel, or close it if it is in front.'},
		{group: 'plans', label: 'Plans', description: 'Act on the open plan and its folder.'},
		{group: 'app', label: 'Everywhere', description: 'Work on every page.'},
	];

	private static byAction: Map<HotkeyAction, HotkeyDefinition> | null = null;

	public static definition(action: HotkeyAction): HotkeyDefinition | null
	{
		if (HotkeyCatalog.byAction === null) {
			HotkeyCatalog.byAction = new Map(HotkeyCatalog.DEFINITIONS.map(definition => [definition.action, definition]));
		}
		return HotkeyCatalog.byAction.get(action) ?? null;
	}

	public static definitionsOf(group: HotkeyGroup): HotkeyDefinition[]
	{
		return HotkeyCatalog.DEFINITIONS.filter(definition => definition.group === group);
	}

	/** The action's name for lists that only have its id (the login settings clash). */
	public static label(action: string): string | null
	{
		return HotkeyCatalog.definition(action as HotkeyAction)?.label ?? null;
	}

}
