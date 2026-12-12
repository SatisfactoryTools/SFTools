import {ChangeDetectionStrategy, Component, computed, effect, Input, OnChanges, OnDestroy, signal, untracked} from '@angular/core';
import {Subscription} from 'rxjs';
import {PlannerActionsService} from '@src/Components/Planner/PlannerActionsService';
import {VersionManager} from '@src/Model/Data/VersionManager';
import {EnabledRecipesResolver} from '@src/Model/Planner/EnabledRecipesResolver';
import {Plan} from '@src/Model/Planner/Plan';
import {PlanManager} from '@src/Model/Planner/PlanManager';
import {RecipeNode} from '@src/Model/Planner/Solver/Response/RecipeNode';
import {RecipeWhatIfResult} from '@src/Model/Planner/WhatIf/RecipeWhatIfResult';
import {RecipeWhatIfService} from '@src/Model/Planner/WhatIf/RecipeWhatIfService';

@Component({
	selector: 'recipe-what-if',
	templateUrl: './RecipeWhatIfComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
})
export class RecipeWhatIfComponent implements OnChanges, OnDestroy
{

	@Input({required: true}) public node!: RecipeNode;

	private readonly runningSignal = signal(false);
	public readonly running = this.runningSignal.asReadonly();

	private readonly resultSignal = signal<RecipeWhatIfResult | null>(null);
	public readonly result = this.resultSignal.asReadonly();

	private readonly errorSignal = signal<string | null>(null);
	public readonly error = this.errorSignal.asReadonly();

	private readonly recipeClassNameSignal = signal<string | null>(null);

	public readonly canTurnOff = computed(() => {
		const settings = this.planManager.activeSettings();
		const data = this.versionManager.activeVersionData();
		const recipe = this.recipeClassNameSignal();
		return !this.planManager.activePlanReadOnly() && settings !== null && data !== null && recipe !== null
			&& this.enabledRecipes.resolve(settings, data).has(recipe);
	});

	private subscription: Subscription | null = null;
	private startedKey: string | null = null;
	private recipeName = '';

	public constructor(
		private readonly whatIf: RecipeWhatIfService,
		private readonly planManager: PlanManager,
		private readonly versionManager: VersionManager,
		private readonly enabledRecipes: EnabledRecipesResolver,
		private readonly actions: PlannerActionsService,
	)
	{
		// Any change to what the calculation reads makes the answer stale, so it is dropped rather than shown wrong.
		effect(() => {
			const key = this.keyOf(this.planManager.activePlan());
			untracked(() => {
				if (this.startedKey !== null && key !== this.startedKey) {
					this.reset();
				}
			});
		});
	}

	public ngOnChanges(): void
	{
		if (this.recipeClassNameSignal() !== this.node.recipe.className) {
			this.reset();
			this.recipeClassNameSignal.set(this.node.recipe.className);
		}
	}

	public ngOnDestroy(): void
	{
		this.reset();
	}

	public run(): void
	{
		const plan = this.planManager.activePlan();
		if (plan === null) {
			return;
		}
		this.reset();
		this.recipeName = this.shownName();
		this.startedKey = this.keyOf(plan);
		this.runningSignal.set(true);
		this.subscription = this.whatIf.run(plan, this.node.recipe).subscribe({
			next: result => {
				this.runningSignal.set(false);
				this.resultSignal.set(result);
			},
			error: (err: unknown) => {
				this.runningSignal.set(false);
				this.errorSignal.set(err instanceof Error ? err.message : String(err));
			},
		});
	}

	public cancel(): void
	{
		this.reset();
	}

	public turnOff(): void
	{
		const recipe = this.recipeClassNameSignal();
		this.reset();
		if (recipe !== null) {
			this.actions.requestRecipeDisable(recipe);
		}
	}

	public summary(result: RecipeWhatIfResult): string
	{
		switch (result.outcome) {
			case 'impossible':
				return result.blockedItemName !== null
					? `Without this recipe the plan can't be calculated (no other way to make ${result.blockedItemName} with your recipes).`
					: "Without this recipe the plan can't be calculated.";
			case 'no-baseline':
				return "The plan can't be calculated with its current settings, so there is nothing to compare with.";
			default:
				return result.changes.length === 0
					? `Without ${this.recipeName}, the plan's totals stay the same.`
					: `Without ${this.recipeName}: ${result.changes.join(', ')}.`;
		}
	}

	/** "Alternate: Iron Wire" reads badly after "Without", so the prefix moves to the end. */
	private shownName(): string
	{
		const name = this.node.recipe.name;
		const prefix = 'Alternate: ';
		return this.node.recipe.alternate && name.startsWith(prefix) ? `${name.slice(prefix.length)} (alternate)` : name;
	}

	private reset(): void
	{
		this.subscription?.unsubscribe();
		this.subscription = null;
		this.startedKey = null;
		this.runningSignal.set(false);
		this.resultSignal.set(null);
		this.errorSignal.set(null);
	}

	private keyOf(plan: Plan | null): string
	{
		if (plan === null) {
			return '';
		}
		const lockedIds = (plan.graph?.nodes ?? []).filter(node => node.locked).map(node => node.id);
		return JSON.stringify([plan.id, plan.requests, plan.inputs, plan.settings, lockedIds]);
	}

}
