import {ChangeDetectionStrategy, Component, DestroyRef, ElementRef, Signal, afterNextRender, computed, Injector, signal, viewChild} from '@angular/core';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {FormsModule} from '@angular/forms';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {faCircleCheck, faLock, faMagnifyingGlass, faTriangleExclamation} from '@fortawesome/free-solid-svg-icons';
import {GameIconComponent} from '@src/Components/Common/GameIconComponent';
import {FindNodeChip} from '@src/Components/Planner/FindNode/FindNodeChip';
import {FindNodeFilter} from '@src/Components/Planner/FindNode/FindNodeFilter';
import {FindNodeMatch} from '@src/Components/Planner/FindNode/FindNodeMatch';
import {FindNodeState} from '@src/Components/Planner/FindNode/FindNodeState';
import {PanelLayoutService} from '@src/Components/Planner/Panel/PanelLayoutService';
import {PlannerLayoutModeService} from '@src/Components/Planner/Panel/PlannerLayoutModeService';
import {PlannerGraphService} from '@src/Components/Planner/PlannerGraphService';
import {AugmenterNode} from '@src/Model/Planner/Solver/Response/AugmenterNode';
import {ByproductNode} from '@src/Model/Planner/Solver/Response/ByproductNode';
import {GeneratorNode} from '@src/Model/Planner/Solver/Response/GeneratorNode';
import {InputNode} from '@src/Model/Planner/Solver/Response/InputNode';
import {MineNode} from '@src/Model/Planner/Solver/Response/MineNode';
import {Node} from '@src/Model/Planner/Solver/Response/Node';
import {ProductNode} from '@src/Model/Planner/Solver/Response/ProductNode';
import {RecipeNode} from '@src/Model/Planner/Solver/Response/RecipeNode';
import {SinkNode} from '@src/Model/Planner/Solver/Response/SinkNode';
import {SubplanNode} from '@src/Model/Planner/Solver/Response/SubplanNode';
import {TextMatcher} from '@src/Model/Search/TextMatcher';
import {VersionManager} from '@src/Model/Data/VersionManager';
import {SelectionTotalsCalculator} from '@src/Model/Planner/Selection/SelectionTotalsCalculator';
import {SpecialClasses} from '@src/Model/Planner/SpecialClasses';

/** Enter goes to the highlighted match and moves the highlight on, so pressing it again walks through every match. */
@Component({
	selector: 'planner-find-node',
	templateUrl: './PlannerFindNodeComponent.html',
	imports: [FormsModule, FaIconComponent, GameIconComponent],
	changeDetection: ChangeDetectionStrategy.Eager,
	styles: `
		.find-node {
			position: absolute;
			z-index: 30;
			width: min(340px, calc(100vw - 20px));
			background: #1b2834;
			border: 1px solid #34475a;
		}
		.find-input { min-width: 0; }
		.find-chips {
			display: flex;
			flex-wrap: wrap;
			gap: 4px;
			padding: 0 8px 6px;
		}
		.find-chip {
			display: inline-flex;
			align-items: center;
			gap: 4px;
			padding: 1px 8px;
			border: 1px solid #4a5d71;
			border-radius: 999px;
			background: transparent;
			color: #dde4ef;
			font-size: 0.8rem;
			line-height: 1.4;
		}
		.find-chip:hover { background: rgba(255, 255, 255, 0.06); }
		.find-chip.on {
			border-color: var(--bs-primary);
			background: var(--sf-orange-dark);
			color: #fff;
		}
		.chip-lock { color: #c9962e; }
		.chip-done { color: #4caf50; }
		.chip-issue { color: #e58a72; }
		.find-chip.on fa-icon { color: #fff; }
		.find-empty {
			padding: 4px 10px 6px;
			font-size: 0.8rem;
			color: var(--sf-muted);
		}
		@media (pointer: coarse) {
			.find-chip { padding: 4px 10px; font-size: 0.9rem; }
		}
		.find-count { white-space: nowrap; }
		.find-list {
			max-height: 260px;
			overflow-y: auto;
			border-top: 1px solid #34475a;
		}
		/* A shorter list keeps the found node in view on a phone. */
		.find-sheet .find-list { max-height: 180px; }
		.find-option {
			display: flex;
			align-items: center;
			gap: 8px;
			width: 100%;
			padding: 4px 10px;
			border: none;
			background: transparent;
			color: #dde4ef;
			text-align: left;
		}
		.find-option:hover { background: rgba(255, 255, 255, 0.06); }
		.find-option.active {
			background: rgba(255, 255, 255, 0.1);
			box-shadow: inset 2px 0 0 var(--bs-primary);
		}
		.find-kind {
			margin-left: auto;
			flex-shrink: 0;
			font-size: 0.75rem;
			color: var(--sf-muted);
		}
	`,
})
export class PlannerFindNodeComponent
{

	public readonly faMagnifyingGlass = faMagnifyingGlass;

	public readonly chips: FindNodeChip[] = [
		{id: 'sloops', label: 'Sloops', icon: null},
		{id: 'locked', label: 'Locked', icon: faLock},
		{id: 'done', label: 'Done', icon: faCircleCheck},
		{id: 'notDone', label: 'Not done', icon: null},
		{id: 'issues', label: 'Has issues', icon: faTriangleExclamation},
	];

	private readonly input = viewChild<ElementRef<HTMLInputElement>>('input');

	public readonly open: Signal<boolean>;

	private readonly querySignal = signal('');
	public readonly query: Signal<string> = this.querySignal.asReadonly();

	private readonly filtersSignal = signal<FindNodeFilter[]>([]);
	public readonly filters: Signal<FindNodeFilter[]> = this.filtersSignal.asReadonly();

	public readonly sloopIcon: Signal<string | null>;

	/** Warning entries are replaced on every canvas render or in-place update, so reading them keeps lock/done states fresh. */
	private readonly nodes = computed<Node[]>(() => {
		this.plannerGraph.warningEntries();
		return this.open() ? this.plannerGraph.nodes() : [];
	});

	private readonly issueIds = computed(() => new Set(this.plannerGraph.warningEntries().map(entry => entry.nodeId)));

	private readonly activeSignal = signal(0);
	public readonly active: Signal<number> = this.activeSignal.asReadonly();

	/** The match the canvas is showing; null until Enter or a click. */
	private readonly shownIdSignal = signal<string | null>(null);

	public readonly matches = computed<FindNodeMatch[]>(() => {
		const query = this.querySignal().trim();
		const filters = this.filtersSignal();
		if (query === '' && filters.length === 0) {
			return [];
		}
		const candidates = this.nodes()
			.filter(node => filters.every(filter => this.passes(node, filter)))
			.map(node => ({id: node.id, name: this.plannerGraph.displayName(node), kind: this.kindOf(node)}));
		if (query === '') {
			return candidates.sort((a, b) => a.name.localeCompare(b.name));
		}
		return this.matcher.rank(candidates, query, candidate => candidate.name);
	});

	public readonly countText = computed(() => {
		const count = this.matches().length;
		if (this.querySignal().trim() === '' && this.filtersSignal().length === 0) {
			return '';
		}
		if (count === 0) {
			return 'No match';
		}
		const shown = this.shownIdSignal();
		const index = this.matches().findIndex(match => match.id === shown);
		return index >= 0 ? `${index + 1} of ${count}` : `${count} found`;
	});

	public constructor(
		public readonly layout: PanelLayoutService,
		public readonly layoutMode: PlannerLayoutModeService,
		private readonly plannerGraph: PlannerGraphService,
		private readonly matcher: TextMatcher,
		private readonly injector: Injector,
		private readonly state: FindNodeState,
		private readonly totals: SelectionTotalsCalculator,
		versionManager: VersionManager,
		destroyRef: DestroyRef,
	)
	{
		this.open = state.open;
		this.sloopIcon = computed(() => versionManager.activeVersionData()?.iconForClassName(SpecialClasses.SomersloopItem) ?? null);
		state.toggleRequests.pipe(takeUntilDestroyed(destroyRef)).subscribe(() => this.toggle());
		destroyRef.onDestroy(() => state.setOpen(false));
	}

	/** Opening it again while open (Ctrl+F twice) goes to the next match, like Enter. */
	public show(focusInput = true): void
	{
		if (this.open() && this.matches().length > 0) {
			this.next(1);
		}
		this.state.setOpen(true);
		if (!focusInput) {
			return;
		}
		afterNextRender({
			write: () => {
				const input = this.input()?.nativeElement;
				input?.focus();
				input?.select();
			},
		}, {injector: this.injector});
	}

	/** The zoom-bar button; on touch screens the keyboard would cover the chips and the graph, so the field is not focused. */
	public toggle(): void
	{
		if (this.open()) {
			this.close();
			return;
		}
		this.show(!matchMedia('(pointer: coarse)').matches);
	}

	public close(): void
	{
		this.state.setOpen(false);
		this.shownIdSignal.set(null);
		this.plannerGraph.focusCanvas();
	}

	public setQuery(query: string): void
	{
		this.querySignal.set(query);
		this.activeSignal.set(0);
		this.shownIdSignal.set(null);
	}

	public isOn(filter: FindNodeFilter): boolean
	{
		return this.filtersSignal().includes(filter);
	}

	/** Done and Not done exclude each other, so turning one on turns the other off. */
	public toggleFilter(filter: FindNodeFilter): void
	{
		const opposite: FindNodeFilter | null = filter === 'done' ? 'notDone' : filter === 'notDone' ? 'done' : null;
		this.filtersSignal.update(filters => filters.includes(filter)
			? filters.filter(other => other !== filter)
			: [...filters.filter(other => other !== opposite), filter]);
		this.activeSignal.set(0);
		this.shownIdSignal.set(null);
	}

	public goTo(index: number): void
	{
		const match = this.matches()[index];
		if (!match) {
			return;
		}
		this.activeSignal.set(index);
		this.shownIdSignal.set(match.id);
		this.plannerGraph.focusNode(match.id);
		if (!matchMedia('(pointer: coarse)').matches) {
			this.input()?.nativeElement.focus();
		}
	}

	public onKeyDown(event: KeyboardEvent): void
	{
		if ((event.key === 'Enter' || event.key === ' ') && (event.target as HTMLElement).closest('.find-chip')) {
			return;
		}
		const count = this.matches().length;
		const findAgain = (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f';
		if (event.key === 'Escape') {
			event.preventDefault();
			event.stopPropagation();
			this.close();
		} else if (event.key === 'Enter' || findAgain) {
			event.preventDefault();
			if (count > 0) {
				this.next(event.shiftKey ? -1 : 1);
			}
		} else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
			event.preventDefault();
			if (count > 0) {
				const step = event.key === 'ArrowDown' ? 1 : -1;
				this.activeSignal.set((this.activeSignal() + step + count) % count);
				this.scrollActiveIntoView();
			}
		}
	}

	/** The first Enter shows the highlighted match; later ones step from the one shown. */
	private next(step: number): void
	{
		const count = this.matches().length;
		const shownIndex = this.matches().findIndex(match => match.id === this.shownIdSignal());
		const index = shownIndex < 0 || shownIndex !== this.activeSignal()
			? this.activeSignal()
			: (shownIndex + step + count) % count;
		this.goTo(index);
		this.scrollActiveIntoView();
	}

	private scrollActiveIntoView(): void
	{
		afterNextRender({
			read: () => document.getElementById(`find-node-option-${this.activeSignal()}`)?.scrollIntoView({block: 'nearest'}),
		}, {injector: this.injector});
	}

	private passes(node: Node, filter: FindNodeFilter): boolean
	{
		switch (filter) {
			case 'sloops': return this.totals.totals([node]).sloops > 0;
			case 'locked': return node.locked;
			case 'done': return node.done;
			case 'notDone': return !node.done;
			case 'issues': return this.issueIds().has(node.id);
		}
	}

	private kindOf(node: Node): string
	{
		if (node instanceof RecipeNode) return node.machine.name;
		if (node instanceof GeneratorNode) return 'Generator';
		if (node instanceof AugmenterNode) return 'Augmenter';
		if (node instanceof SinkNode) return 'Sink';
		if (node instanceof MineNode) return 'Resource';
		if (node instanceof InputNode) return 'Input';
		if (node instanceof ProductNode) return 'Product';
		if (node instanceof ByproductNode) return 'Byproduct';
		if (node instanceof SubplanNode) return 'Subplan';
		return '';
	}

}
