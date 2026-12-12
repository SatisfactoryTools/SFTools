import {Component, ChangeDetectionStrategy, Input, OnChanges, OnDestroy} from '@angular/core';
import {CodexPanelLinkDirective} from '@src/Components/Planner/CodexPanelLinkDirective';
import {FormsModule} from '@angular/forms';
import {NumberInputDirective} from '@src/Components/Common/NumberInputDirective';
import {GameIconComponent} from '@src/Components/Common/GameIconComponent';
import {GoToNodeButtonComponent} from '@src/Components/Planner/Panels/GoToNode/GoToNodeButtonComponent';
import {PlannerActionsService} from '@src/Components/Planner/PlannerActionsService';
import {Item} from '@src/Model/Data/Entities/Item';
import {Formulas} from '@src/Model/Planner/Formulas';
import {NodeResizer} from '@src/Model/Planner/NodeResizer';
import {GeneratorNode} from '@src/Model/Planner/Solver/Response/GeneratorNode';
import {ItemAmountNode} from '@src/Model/Planner/Solver/Response/ItemAmountNode';
import {Node} from '@src/Model/Planner/Solver/Response/Node';
import {RateFormatter} from '@src/Model/RateFormatter';
import {DebouncedApply} from '@src/Components/Planner/Panels/Inspector/DebouncedApply';
import {NodeLockButtonComponent} from '@src/Components/Planner/Panels/Inspector/NodeLockButtonComponent';
import {InspectorMenuButtonComponent} from '@src/Components/Planner/Panels/Inspector/InspectorMenuButtonComponent';
import {ModLabelComponent} from '@src/Components/Mods/ModLabelComponent';
import {PluralPipe} from '@src/Components/Common/PluralPipe';

@Component({
	selector: 'amount-node-editor',
	templateUrl: './AmountNodeEditorComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [CodexPanelLinkDirective, NumberInputDirective, PluralPipe, ModLabelComponent, InspectorMenuButtonComponent, FormsModule, GameIconComponent, GoToNodeButtonComponent, NodeLockButtonComponent],
})
export class AmountNodeEditorComponent implements OnChanges, OnDestroy
{

	private static readonly typeLabels: Record<string, string> = {
		input: 'Input',
		product: 'Product',
		mine: 'Resource',
		byproduct: 'Byproduct',
		sink: 'Sink',
		generator: 'Generator',
	};

	@Input({required: true}) public node!: Node;

	public amount = 0;

	public clockSpeed = 100;

	private draftClockBase = 100;

	/** A pending apply must flush against the node the user edited, even after the selection moved on. */
	private loadedNode: Node | null = null;

	private readonly apply = new DebouncedApply(() => this.applyDraft());

	public constructor(
		private readonly actions: PlannerActionsService,
		private readonly resizer: NodeResizer,
		public readonly rateFormatter: RateFormatter,
	)
	{
	}

	public ngOnChanges(): void
	{
		if (this.loadedNode?.id === this.node.id) {
			this.loadedNode = this.node;
			// An applied update coming back: reflect what stuck (the reconciler may clamp elastic nodes) unless the user kept typing.
			if (!this.apply.pending) {
				this.amount = this.node.amount;
				this.clockSpeed = this.draftClockBase = this.generator?.clockSpeed ?? 100;
			}
			return;
		}
		this.apply.flush();
		this.loadedNode = this.node;
		this.amount = this.node.amount;
		this.clockSpeed = this.draftClockBase = this.generator?.clockSpeed ?? 100;
	}

	public ngOnDestroy(): void
	{
		this.apply.destroy();
	}

	public get typeLabel(): string
	{
		return AmountNodeEditorComponent.typeLabels[this.node.type] ?? this.node.type;
	}

	public get codexPath(): string | null
	{
		const generator = this.generator;
		if (generator !== null) {
			return `buildings/${generator.generator.className}`;
		}
		return this.item !== null ? `items/${this.item.className}` : null;
	}

	public get item(): Item | null
	{
		return this.node instanceof ItemAmountNode ? this.node.item : null;
	}

	public get generator(): GeneratorNode | null
	{
		return this.node instanceof GeneratorNode ? this.node : null;
	}

	public get iconHash(): string | null
	{
		return this.item?.icon ?? this.generator?.generator.icon ?? null;
	}

	public get amountLabel(): string
	{
		return this.generator ? 'Machines' : 'Rate';
	}

	public get unit(): string | null
	{
		const item = this.item;
		return item ? this.rateFormatter.unit(item) : null;
	}

	public get draftPower(): number | null
	{
		const generator = this.generator;
		return generator
			? Formulas.generatorPowerProduction(generator.generator, this.amount || 0, this.draftClock)
			: null;
	}

	public get draftShards(): number
	{
		return Math.ceil((this.amount || 0) - 1e-9) * Formulas.powerShards(this.draftClock);
	}

	public get canClock(): boolean
	{
		return this.generator?.generator.canOverclock ?? false;
	}

	/** Restating the count at the new clock keeps the power, so the graph's flows stay as they were. */
	public onClockChange(): void
	{
		const clock = this.draftClock;
		if (clock !== this.draftClockBase && this.draftClockBase > 0) {
			this.amount = Math.round((this.amount || 0) * this.draftClockBase / clock * 1e6) / 1e6;
		}
		this.draftClockBase = clock;
		this.apply.schedule();
	}

	private get draftClock(): number
	{
		return Formulas.clampClock(this.clockSpeed || 100);
	}

	public onAmountChange(): void
	{
		this.apply.schedule();
	}

	private applyDraft(): void
	{
		const node = this.loadedNode;
		const amount = this.amount || 0;
		if (!node || amount <= 0) {
			return;
		}
		if (node instanceof GeneratorNode) {
			const clock = this.draftClock;
			if (Math.abs(amount - node.amount) <= 1e-9 && clock === node.clockSpeed) {
				return;
			}
			const replacement = this.resizer.withGenerator(node, amount, clock);
			if (replacement) {
				this.actions.requestNodeUpdate(replacement);
			}
			return;
		}
		if (Math.abs(amount - node.amount) <= 1e-9) {
			return;
		}
		const updated = this.resizer.withSize(node, amount);
		if (updated) {
			this.actions.requestNodeUpdate(updated);
		}
	}

}
