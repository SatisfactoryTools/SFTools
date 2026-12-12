import {Injectable} from '@angular/core';
import {PortInfo} from '@src/Components/Planner/Canvas/PortInfo';
import {NodeTooltipContent} from '@src/Components/Planner/Tooltip/NodeTooltipContent';
import {VersionManager} from '@src/Model/Data/VersionManager';
import {Graph} from '@src/Model/Planner/Graph/Graph';
import {GraphNodeWarnings} from '@src/Model/Planner/Graph/GraphNodeWarnings';
import {GraphReconciler} from '@src/Model/Planner/Graph/GraphReconciler';
import {GraphWarningDetail} from '@src/Model/Planner/Graph/GraphWarningDetail';
import {GraphWarningEntry} from '@src/Model/Planner/Graph/GraphWarningEntry';
import {AugmenterNode} from '@src/Model/Planner/Solver/Response/AugmenterNode';
import {GeneratorNode} from '@src/Model/Planner/Solver/Response/GeneratorNode';
import {ItemAmountNode} from '@src/Model/Planner/Solver/Response/ItemAmountNode';
import {Node} from '@src/Model/Planner/Solver/Response/Node';
import {RecipeNode} from '@src/Model/Planner/Solver/Response/RecipeNode';
import {SubplanNode} from '@src/Model/Planner/Solver/Response/SubplanNode';
import {RateFormatter} from '@src/Model/RateFormatter';

@Injectable({providedIn: 'root'})
export class GraphTooltipPresenter
{

	public static readonly INDICATOR_SELECTOR = '.pn-badge';

	public constructor(
		private readonly versionManager: VersionManager,
		private readonly rateFormatter: RateFormatter,
		private readonly reconciler: GraphReconciler,
	)
	{
	}

	public warningEntries(graph: Graph, warningsById: Map<string, GraphNodeWarnings>): GraphWarningEntry[]
	{
		const entries: GraphWarningEntry[] = [];
		graph.nodes.forEach(node => {
			const warnings = warningsById.get(node.id);
			if (!warnings) {
				return;
			}
			entries.push({
				nodeId: node.id,
				nodeName: node.getDisplayName(),
				nodeIcon: this.warningNodeIcon(node),
				details: [...this.inputDetails(warnings), ...this.outputDetails(warnings), ...this.capacityDetails(warnings)],
			});
		});
		return entries;
	}

	/** For one of the indicators matched by INDICATOR_SELECTOR; null when there is nothing to tell. */
	public indicatorTooltip(indicator: Element, node: Node, warnings: GraphNodeWarnings | undefined): NodeTooltipContent | null
	{
		const badge = indicator.closest('.pn-badge') ?? indicator;
		if (badge.classList.contains('pn-badge-lock')) {
			return this.lockTooltip(node);
		}
		if (badge.classList.contains('pn-badge-done')) {
			return {title: `${node.getDisplayName()} - done`, lines: ['Marked as done.', 'Unmark it from the right-click menu.']};
		}
		if (badge.classList.contains('pn-badge-sloop')) {
			return this.sloopTooltip(node);
		}
		if (!warnings) {
			return null;
		}
		const details = [...this.inputDetails(warnings), ...this.outputDetails(warnings), ...this.capacityDetails(warnings)];
		if (details.length === 0) {
			return null;
		}
		return {
			title: `${node.getDisplayName()} - ${details.length === 1 ? 'problem' : `${details.length} problems`}`,
			lines: details.map(detail => `${detail.title} - ${detail.text}`),
		};
	}

	public portTooltip(node: Node, port: PortInfo, graph: Graph): NodeTooltipContent
	{
		const item = this.versionManager.activeItem(port.itemClassName);
		const rate = (amount: number): string => this.rateFormatter.rate(amount, item);
		const out = port.side === 'out';
		const ios = out ? node.outputs : node.inputs;
		const total = ios.filter(io => io.item.className === port.itemClassName).reduce((sum, io) => sum + io.maxAmount, 0);
		const open = out
			? this.reconciler.spareOutput(graph, node.id, port.itemClassName)
			: this.reconciler.remainingDemand(graph, node.id, port.itemClassName);
		let line: string;
		if (open <= 1e-6) {
			line = `All ${rate(total)} ${out ? 'goes to' : 'comes from'} other nodes. Drag to add another connection.`;
		} else if (Math.abs(open - total) <= 1e-6) {
			line = `${rate(open)} ${out ? 'not used' : 'not supplied'} yet. Drag to connect it.`;
		} else {
			line = `${rate(open)} of ${rate(total)} ${out ? 'not used' : 'not supplied'} yet. Drag to connect it.`;
		}
		return {title: item?.name ?? port.itemClassName, lines: [line]};
	}

	private sloopTooltip(node: Node): NodeTooltipContent | null
	{
		if (!(node instanceof RecipeNode)) {
			return null;
		}
		const sloops = node.groups.reduce((sum, group) => sum + group.machines * group.sloops, 0);
		return {title: `${node.getDisplayName()} - sloops`, lines: [`Uses ${sloops} ${sloops === 1 ? 'sloop' : 'sloops'}.`]};
	}

	private lockTooltip(node: Node): NodeTooltipContent
	{
		if (node instanceof SubplanNode) {
			return {
				title: `${node.getDisplayName()} - locked`,
				lines: [
					'Subplans are always locked.',
					...(node.idle
						? ['Not used: the last calculation needed none of it.']
						: node.buildCount > 1 ? [`${node.buildCount} copies here.`] : []),
					node.sizing === 'follows' ? 'Its size follows this plan.'
						: node.sizing === 'copies' ? 'This plan picks how many copies to build.'
						: 'Its count is set by hand.',
					'Double-click to open it.',
				],
			};
		}
		return {
			title: `${node.getDisplayName()} - locked`,
			lines: [
				'The calculation will not change this node.',
				'Unlock it from the right-click menu or the Inspector.',
			],
		};
	}

	/** Deliberately ignores the graph display settings, unlike the canvas node icon. */
	private warningNodeIcon(node: Node): string | null
	{
		if (node instanceof RecipeNode) {
			return node.machine.icon;
		}
		if (node instanceof GeneratorNode) {
			return node.generator.icon;
		}
		if (node instanceof AugmenterNode) {
			return node.building.icon;
		}
		if (node instanceof ItemAmountNode) {
			return node.item.icon;
		}
		return null;
	}

	private inputDetails(warnings: GraphNodeWarnings): GraphWarningDetail[]
	{
		return warnings.inputs.map((warning): GraphWarningDetail => {
			const item = this.versionManager.activeItem(warning.itemClassName);
			return {
				kind: 'input',
				iconHash: item?.icon ?? null,
				title: item?.name ?? warning.itemClassName,
				text: `needs ${this.rateFormatter.rate(warning.required, item)}, receiving ${this.rateFormatter.rate(warning.supplied, item)}`,
			};
		});
	}

	private outputDetails(warnings: GraphNodeWarnings): GraphWarningDetail[]
	{
		return warnings.outputs.map((warning): GraphWarningDetail => {
			const item = this.versionManager.activeItem(warning.itemClassName);
			const shared = {iconHash: item?.icon ?? null, title: item?.name ?? warning.itemClassName};
			if (warning.produced > warning.consumed) {
				return {...shared, kind: 'surplus', text: `${this.rateFormatter.rate(warning.produced - warning.consumed, item)} not used`};
			}
			return {
				...shared,
				kind: 'output',
				text: `sending ${this.rateFormatter.rate(warning.consumed, item)}, producing only ${this.rateFormatter.rate(warning.produced, item)}`,
			};
		});
	}

	/** Clock precision, so a 0.0001% shortfall doesn't read as 100%. */
	private capacityDetails(warnings: GraphNodeWarnings): GraphWarningDetail[]
	{
		const warning = warnings.capacity;
		if (warning === null) {
			return [];
		}
		return [{
			kind: 'capacity',
			iconHash: null,
			title: 'Machines',
			text: `the target needs ${this.rateFormatter.clock(warning.target / warning.capacity * 100)}% of what the `
				+ 'machines can do',
		}];
	}

}
