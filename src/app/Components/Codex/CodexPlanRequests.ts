import {Injectable, Signal, computed, signal} from '@angular/core';
import {CodexPlanExecutor} from '@src/Components/Codex/CodexPlanExecutor';
import {CodexPlanRequest} from '@src/Components/Codex/CodexPlanRequest';
import {CodexPlanTarget} from '@src/Components/Codex/CodexPlanTarget';
import {Recipe} from '@src/Model/Data/Entities/Recipe';
import {VersionManager} from '@src/Model/Data/VersionManager';
import {EnabledRecipesResolver} from '@src/Model/Planner/EnabledRecipesResolver';
import {Plan} from '@src/Model/Planner/Plan';
import {PlanManager} from '@src/Model/Planner/PlanManager';
import {PlannerLinks} from '@src/Model/Planner/PlannerLinks';
import {PlannerLocationService} from '@src/Model/Planner/PlannerLocationService';
import {SettingsGroups} from '@src/Model/Planner/SettingsGroups';

/**
 * The codex's "Make this" and "Use this recipe" buttons. Inside the planner they change the open plan right away (one
 * undoable step); on the codex page the request waits until the planner has opened the plan, so it is undoable there too.
 */
@Injectable({providedIn: 'root'})
export class CodexPlanRequests
{

	private readonly executorSignal = signal<CodexPlanExecutor | null>(null);
	private readonly pendingSignal = signal<CodexPlanRequest | null>(null);
	public readonly pending: Signal<CodexPlanRequest | null> = this.pendingSignal.asReadonly();

	public readonly target: Signal<CodexPlanTarget | null> = computed(() => {
		if (this.executorSignal() !== null) {
			const plan = this.planManager.activePlan();
			return plan !== null && !this.planManager.activePlanReadOnly() ? {plan, open: true} : null;
		}
		const version = this.versionManager.activeVersion();
		const location = this.plannerLocation.location();
		if (version === null || location === null || location.planId === null || location.versionSlug !== this.versionManager.urlSlug(version)) {
			return null;
		}
		const plan = this.planManager.loadedForActiveVersion() ? this.planManager.findPlan(location.planId) : null;
		return plan !== null && !this.planManager.isReadOnlyPlan(plan.id) ? {plan, open: false} : null;
	});

	public constructor(
		private readonly planManager: PlanManager,
		private readonly versionManager: VersionManager,
		private readonly plannerLocation: PlannerLocationService,
		private readonly plannerLinks: PlannerLinks,
		private readonly enabledRecipes: EnabledRecipesResolver,
	)
	{
	}

	public register(executor: CodexPlanExecutor): void
	{
		this.executorSignal.set(executor);
	}

	public unregister(executor: CodexPlanExecutor): void
	{
		if (this.executorSignal() === executor) {
			this.executorSignal.set(null);
		}
	}

	public take(): CodexPlanRequest | null
	{
		const request = this.pendingSignal();
		this.pendingSignal.set(null);
		return request;
	}

	/** Only recipes a machine makes can be turned on, and only where the plan's own recipe list decides. */
	public canUseRecipe(recipe: Recipe, plan: Plan): boolean
	{
		return recipe.producedIn.length > 0 && !recipe.inBuildGun && this.recipesEditable(plan);
	}

	public recipesEditable(plan: Plan): boolean
	{
		return !this.planManager.fixedGroupsOf(plan).includes('recipes') && !SettingsGroups.parentGroupsOf(plan).includes('recipes');
	}

	public isRecipeOn(recipe: Recipe, plan: Plan): boolean
	{
		const data = this.versionManager.activeVersionData();
		return data !== null && this.enabledRecipes.resolve(plan.settings, data).has(recipe.className);
	}

	public makeItem(itemClassName: string, newPlan: boolean): void
	{
		const target = newPlan ? null : this.target();
		this.send({kind: 'make', className: itemClassName, planId: target?.plan.id ?? null});
	}

	public useRecipe(recipeClassName: string): void
	{
		const target = this.target();
		if (target !== null) {
			this.send({kind: 'recipe', className: recipeClassName, planId: target.plan.id});
		}
	}

	private send(request: CodexPlanRequest): void
	{
		const executor = this.executorSignal();
		if (executor !== null) {
			executor.run(request);
			return;
		}
		const version = this.versionManager.activeVersion();
		if (version === null) {
			return;
		}
		this.pendingSignal.set(request);
		void this.plannerLinks.open(version, request.planId);
	}

}
