import {Injectable, OnDestroy, effect, untracked} from '@angular/core';
import {CodexPlanExecutor} from '@src/Components/Codex/CodexPlanExecutor';
import {CodexPlanRequest} from '@src/Components/Codex/CodexPlanRequest';
import {CodexPlanRequests} from '@src/Components/Codex/CodexPlanRequests';
import {PanelLayoutService} from '@src/Components/Planner/Panel/PanelLayoutService';
import {CalculatorTabStateService} from '@src/Components/Planner/Panels/Calculator/CalculatorTabStateService';
import {RequestRateFocus} from '@src/Components/Planner/Panels/Calculator/Tabs/Production/RequestRateFocus';
import {PlanHistoryService} from '@src/Components/Planner/PlanHistoryService';
import {PlannerActionsService} from '@src/Components/Planner/PlannerActionsService';
import {VersionManager} from '@src/Model/Data/VersionManager';
import {EnabledRecipesResolver} from '@src/Model/Planner/EnabledRecipesResolver';
import {PlanManager} from '@src/Model/Planner/PlanManager';

/** Carries out the codex's "Make this" and "Use this recipe" on the open plan; each is a normal, undoable edit. */
@Injectable()
export class PlannerCodexActions implements CodexPlanExecutor, OnDestroy
{

	private static readonly DEFAULT_RATE = 10;

	public constructor(
		private readonly requests: CodexPlanRequests,
		private readonly planManager: PlanManager,
		private readonly versionManager: VersionManager,
		private readonly enabledRecipes: EnabledRecipesResolver,
		private readonly actions: PlannerActionsService,
		private readonly history: PlanHistoryService,
		private readonly panelLayout: PanelLayoutService,
		private readonly calculatorTabs: CalculatorTabStateService,
		private readonly rateFocus: RequestRateFocus,
	)
	{
		requests.register(this);
		// A request from the codex page waits for the planner to load and show its plan, so its history starts before the change.
		effect(() => {
			const pending = this.requests.pending();
			if (pending === null || !this.planManager.loadedForActiveVersion() || this.versionManager.activeVersionData() === null) {
				return;
			}
			if (pending.planId !== null && this.planManager.activePlan()?.id !== pending.planId) {
				return;
			}
			untracked(() => {
				const request = this.requests.take();
				if (request !== null) {
					setTimeout(() => this.run(request));
				}
			});
		});
	}

	public ngOnDestroy(): void
	{
		this.requests.unregister(this);
	}

	public run(request: CodexPlanRequest): void
	{
		if (request.kind === 'recipe') {
			this.turnOnRecipe(request.className, request.planId);
			return;
		}
		this.make(request.className, request.planId);
	}

	private make(itemClassName: string, planId: string | null): void
	{
		const plan = planId !== null ? this.planManager.activePlan() : null;
		this.rateFocus.request(itemClassName);
		this.calculatorTabs.setActiveTab('request');
		this.panelLayout.focusPanel('calculator');

		if (plan === null || plan.id !== planId || this.planManager.activePlanReadOnly()) {
			const created = this.planManager.createPlan('', null);
			this.planManager.setActivePlan(created.id);
			this.planManager.setRequests(created.id, [{itemClassName, ratePerMinute: PlannerCodexActions.DEFAULT_RATE}]);
			// The auto-recalc watcher ignores plan switches, and this plan got its first item in the same tick it was opened.
			if (this.planManager.activeSettings()?.calculationMode === 'automatic') {
				this.actions.requestCalculate();
			}
			return;
		}

		const requests = plan.requests.filter(request => request.itemClassName !== '');
		if (requests.some(request => request.itemClassName === itemClassName)) {
			return;
		}
		const name = this.versionManager.activeItem(itemClassName)?.name ?? itemClassName;
		this.history.note(`Add ${name}`);
		this.planManager.setRequests(plan.id, [...requests, {itemClassName, ratePerMinute: PlannerCodexActions.DEFAULT_RATE}]);
	}

	private turnOnRecipe(recipeClassName: string, planId: string | null): void
	{
		const plan = this.planManager.activePlan();
		const settings = this.planManager.activeSettings();
		const data = this.versionManager.activeVersionData();
		const recipe = data?.searchRecipeByClassName(recipeClassName);
		if (plan === null || plan.id !== planId || settings === null || data === null || recipe === undefined) {
			return;
		}
		const enabled = this.enabledRecipes.resolve(settings, data);
		if (enabled.has(recipeClassName)) {
			return;
		}
		enabled.add(recipeClassName);
		this.history.note(`Turn on ${recipe.name}`);
		this.planManager.patchActiveSettings({enabledRecipes: [...enabled].sort()});
	}

}
