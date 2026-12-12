import {faArrowRightArrowLeft, faArrowsSplitUpAndLeft, faBan, faBook, faBoxOpen, faCheck, faCompress, faCrosshairs, faDiagramProject, faExpand, faFolderOpen, faLock, faLockOpen, faRotateLeft, faTrashCan, faXmark} from '@fortawesome/free-solid-svg-icons';
import {ContextMenuItem} from '@src/Components/Planner/ContextMenu/ContextMenuItem';
import {NodeResizeOptions} from '@src/Components/Planner/ContextMenu/NodeResizeOptions';
import {NodeSplitOptions} from '@src/Components/Planner/ContextMenu/NodeSplitOptions';
import {PlannerContextMenu} from '@src/Components/Planner/ContextMenu/PlannerContextMenu';
import {PanelLayoutService} from '@src/Components/Planner/Panel/PanelLayoutService';
import {PlannerActionsService} from '@src/Components/Planner/PlannerActionsService';
import {PlannerGraphService} from '@src/Components/Planner/PlannerGraphService';
import {PlannerPanelLinks} from '@src/Components/Planner/PlannerPanelLinks';
import {HotkeyAction} from '@src/Model/Hotkeys/HotkeyAction';
import {NodeSplitMode} from '@src/Model/Planner/NodeSplitMode';
import {ByproductNode} from '@src/Model/Planner/Solver/Response/ByproductNode';
import {ItemAmountNode} from '@src/Model/Planner/Solver/Response/ItemAmountNode';
import {GeneratorNode} from '@src/Model/Planner/Solver/Response/GeneratorNode';
import {InputNode} from '@src/Model/Planner/Solver/Response/InputNode';
import {MineNode} from '@src/Model/Planner/Solver/Response/MineNode';
import {Node} from '@src/Model/Planner/Solver/Response/Node';
import {ProductNode} from '@src/Model/Planner/Solver/Response/ProductNode';
import {RecipeNode} from '@src/Model/Planner/Solver/Response/RecipeNode';
import {SubplanNode} from '@src/Model/Planner/Solver/Response/SubplanNode';

export class NodeContextMenu extends PlannerContextMenu
{

	private static readonly TYPE_LABELS: Record<string, string> = {
		input: 'input',
		mine: 'resource',
		product: 'product',
		byproduct: 'byproduct',
	};

	public constructor(
		private readonly node: Node,
		private readonly resize: NodeResizeOptions,
		private readonly splits: NodeSplitOptions,
		private readonly conversion: ItemAmountNode | null,
		private readonly actions: PlannerActionsService,
		private readonly panelLayout: PanelLayoutService,
		private readonly plannerGraph: PlannerGraphService,
		private readonly panelLinks: PlannerPanelLinks,
		/** Opened from the inspector: inspecting, locking and opening a subplan are buttons there already. */
		private readonly inInspector = false,
	)
	{
		super();
	}

	public override getTitle(): string
	{
		return this.node.getDisplayName();
	}

	public getItems(): ContextMenuItem[]
	{
		const items: ContextMenuItem[] = this.inInspector ? [] : [
			{
				label: 'Inspect node…',
				icon: faCrosshairs,
				hotkey: 'graph.inspectNode',
				action: () => {
					this.plannerGraph.selectNodeById(this.node.id);
					// focusPanel, not openPanel: an inspector hidden behind another tab must come to the front.
					this.panelLayout.focusPanel('inspector');
				},
			},
		];

		if (this.node instanceof SubplanNode && !this.inInspector) {
			const subplanId = this.node.subplanId;
			items.push({
				label: 'Open subplan',
				icon: faFolderOpen,
				hotkey: 'graph.openSubplan',
				action: () => this.actions.requestSubplanOpen(subplanId),
			});
		}

		items.push({
			label: this.node.done ? 'Mark as not done' : 'Mark as done',
			icon: this.node.done ? faRotateLeft : faCheck,
			hotkey: 'graph.toggleDone',
			action: () => this.actions.requestNodeDone({nodeIds: [this.node.id], done: !this.node.done}),
		});

		if (this.node.canToggleLock() && !this.inInspector) {
			items.push({
				label: this.node.locked ? 'Unlock node' : 'Lock node',
				icon: this.node.locked ? faLockOpen : faLock,
				hotkey: 'graph.toggleLock',
				action: () => this.actions.requestNodeLock({nodeIds: [this.node.id], locked: !this.node.locked}),
			});
		}

		items.push(...this.requestItems());

		if (this.conversion) {
			const conversion = this.conversion;
			items.push({
				label: `Convert to ${NodeContextMenu.TYPE_LABELS[conversion.type] ?? conversion.type}`,
				icon: faArrowRightArrowLeft,
				hotkey: 'graph.convertNodeType',
				action: () => this.actions.requestNodeUpdate(conversion),
			});
		}

		const codexPath = this.codexPath();
		if (codexPath !== null) {
			items.push({
				label: 'Show in codex',
				icon: faBook,
				action: () => this.panelLinks.openCodex(codexPath),
			});
		}

		items.push({
			label: 'Split or resize',
			icon: faArrowsSplitUpAndLeft,
			action: () => undefined,
			children: [
				...(this.node instanceof SubplanNode ? [] : [
					this.splitItem('inputs', 'graph.splitByInputs', 'Split by inputs', this.splits.inputs, 'one per incoming connection'),
					this.splitItem('outputs', 'graph.splitByOutputs', 'Split by outputs', this.splits.outputs, 'one per outgoing connection'),
					this.splitItem('both', 'graph.splitByBoth', 'Split by inputs and outputs', this.splits.both, 'each with one source and one target'),
				]),
				this.resizeItem('graph.shrinkToConnections', 'Shrink to connections', faCompress, this.resize.minimise),
				this.resizeItem('graph.growToConnections', 'Grow to connections', faExpand, this.resize.maximise),
			],
		});

		if (this.node instanceof SubplanNode) {
			items.push({
				label: 'Unpack subplan',
				icon: faBoxOpen,
				hotkey: 'graph.unpackSubplan',
				hint: 'Moves its nodes into this plan and deletes the subplan. Its own subplans move here too.',
				action: () => this.actions.requestSubplanUnpack(this.node.id),
			});
		} else {
			items.push({
				label: 'Convert to subplan',
				icon: faDiagramProject,
				hotkey: 'graph.convertToSubplan',
				action: () => this.actions.requestSubplanConvert([this.node.id]),
			});
		}

		items.push({
			label: 'Delete node',
			icon: faTrashCan,
			hotkey: 'graph.deleteNode',
			action: () => this.actions.requestNodeDelete([this.node.id]),
		});

		return items;
	}

	private codexPath(): string | null
	{
		const node = this.node;
		if (node instanceof RecipeNode) {
			return `recipes/${node.recipe.className}`;
		}
		if (node instanceof GeneratorNode) {
			return `buildings/${node.generator.className}`;
		}
		if (node instanceof ItemAmountNode) {
			return `items/${node.item.className}`;
		}
		return null;
	}

	private requestItems(): ContextMenuItem[]
	{
		const node = this.node;

		if (node instanceof RecipeNode) {
			return [
				{
					label: 'Disable recipe',
					icon: faBan,
					hotkey: 'graph.disableItem',
					action: () => this.actions.requestRecipeDisable(node.recipe.className),
				},
				{
					label: `Disable machine (${node.machine.name})`,
					icon: faBan,
					hotkey: 'graph.disableMachine',
					action: () => this.actions.requestMachineDisable(node.machine.className),
				},
			];
		}

		if (node instanceof GeneratorNode) {
			return [
				{
					label: `Disable fuel (${node.fuel.item.name})`,
					icon: faBan,
					hotkey: 'graph.disableItem',
					action: () => this.actions.requestFuelDisable({
						generatorClassName: node.generator.className,
						fuelItemClassName: node.fuel.item.className,
					}),
				},
				{
					label: 'Disable generator',
					icon: faBan,
					hotkey: 'graph.disableMachine',
					action: () => this.actions.requestGeneratorDisable(node.generator.className),
				},
			];
		}

		if (node instanceof ByproductNode) {
			return [{
				label: 'Disable byproduct',
				icon: faBan,
				hotkey: 'graph.disableItem',
				action: () => this.actions.requestByproductDisable(node.item.className),
			}];
		}

		if (node instanceof ProductNode) {
			return [{
				label: 'Remove product',
				icon: faXmark,
				hotkey: 'graph.removeItem',
				action: () => this.actions.requestProductRemove(node.item.className),
			}];
		}

		if (node instanceof MineNode) {
			return [{
				label: 'Disable resource',
				icon: faBan,
				hotkey: 'graph.disableItem',
				action: () => this.actions.requestResourceDisable(node.item.className),
			}];
		}

		if (node instanceof InputNode) {
			return [{
				label: 'Remove input',
				icon: faXmark,
				hotkey: 'graph.removeItem',
				action: () => this.actions.requestInputRemove(node.item.className),
			}];
		}

		return [];
	}

	private splitItem(mode: NodeSplitMode, hotkey: HotkeyAction, label: string, count: number, description: string): ContextMenuItem
	{
		return {
			label,
			icon: faArrowsSplitUpAndLeft,
			hotkey,
			disabled: count < 2,
			hint: `Splits into ${count} nodes, ${description}.`,
			action: () => this.actions.requestNodeSplit({nodeId: this.node.id, mode}),
		};
	}

	private resizeItem(hotkey: HotkeyAction, label: string, icon: ContextMenuItem['icon'], replacement: Node | null): ContextMenuItem
	{
		return {
			label,
			icon,
			hotkey,
			disabled: replacement === null,
			action: () => {
				if (replacement) {
					this.actions.requestNodeUpdate(replacement);
				}
			},
		};
	}

}
