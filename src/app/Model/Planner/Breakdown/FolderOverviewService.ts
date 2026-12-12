import {Injectable} from '@angular/core';
import {Item} from '@src/Model/Data/Entities/Item';
import {VersionManager} from '@src/Model/Data/VersionManager';
import {FolderBuildingRow} from '@src/Model/Planner/Breakdown/FolderBuildingRow';
import {FolderOverview} from '@src/Model/Planner/Breakdown/FolderOverview';
import {FolderPlanRow} from '@src/Model/Planner/Breakdown/FolderPlanRow';
import {FolderProductionRow} from '@src/Model/Planner/Breakdown/FolderProductionRow';
import {ProductionKind} from '@src/Model/Planner/Breakdown/ProductionKind';
import {ProductionKindOrder} from '@src/Model/Planner/Breakdown/ProductionKindOrder';
import {FolderRecipeRow} from '@src/Model/Planner/Breakdown/FolderRecipeRow';
import {FolderResourceRow} from '@src/Model/Planner/Breakdown/FolderResourceRow';
import {PlanAmount} from '@src/Model/Planner/Breakdown/PlanAmount';
import {PlanBreakdownService} from '@src/Model/Planner/Breakdown/PlanBreakdownService';
import {ResourceUsageRow} from '@src/Model/Planner/Breakdown/ResourceUsageRow';
import {Folder} from '@src/Model/Planner/Folder';
import {Plan} from '@src/Model/Planner/Plan';
import {PlanManager} from '@src/Model/Planner/PlanManager';
import {PlanNameResolver} from '@src/Model/Planner/PlanNameResolver';
import {PowerDraw} from '@src/Model/Planner/PowerDraw';
import {ResourcePoolService} from '@src/Model/Planner/Pool/ResourcePoolService';
import {SettingsGroups} from '@src/Model/Planner/SettingsGroups';

@Injectable({providedIn: 'root'})
export class FolderOverviewService
{

	public constructor(
		private readonly planManager: PlanManager,
		private readonly breakdown: PlanBreakdownService,
		private readonly pool: ResourcePoolService,
		private readonly planNames: PlanNameResolver,
		private readonly versionManager: VersionManager,
	)
	{
	}

	public overview(folder: Folder): FolderOverview
	{
		const plans = this.planManager.innerPlans(folder.id).filter(plan => plan.parentPlanId === null);
		const resourcesMode = this.planManager.folderGroupMode(folder, 'resources');
		const resourceRows = new Map(plans.map(plan => [plan.id, this.breakdown.resources(plan)]));

		const planRows: FolderPlanRow[] = plans.map(plan => {
			const power = this.breakdown.power(plan);
			const cost = this.breakdown.buildCost(plan);
			return {
				planId: plan.id,
				name: this.planNames.displayName(plan),
				manual: (plan.settings.calculationMode ?? 'automatic') !== 'automatic' || (plan.metadata.graphDirty ?? false),
				outdated: (plan.metadata.recalculationNeeded ?? false) || this.pool.overUsed(plan).length > 0,
				failed: plan.metadata.calculationFailure !== undefined,
				consumption: power.consumption,
				production: power.production,
				net: power.net,
				shards: cost.shards,
				sloops: cost.sloops,
				buildings: cost.machines,
				resources: (resourceRows.get(plan.id) ?? [])
					.filter(row => row.used > 1e-6)
					.sort((a, b) => b.used - a.used),
			};
		});

		const buildings = this.buildings(plans);

		return {
			plans: planRows,
			fixedSummary: SettingsGroups.fixedSummaryOf(folder),
			resourcesMode,
			resources: this.resources(folder, plans, resourceRows, resourcesMode !== 'default'),
			production: this.production(plans),
			buildings,
			totalBuildings: buildings.reduce((sum, row) => sum + row.machines, 0),
			recipes: this.recipes(plans),
			consumption: PowerDraw.sum(planRows.map(row => row.consumption)),
			powerProduction: planRows.reduce((sum, row) => sum + row.production, 0),
			netPower: PowerDraw.sum(planRows.map(row => row.net)),
			shards: planRows.reduce((sum, row) => sum + row.shards, 0),
			sloops: planRows.reduce((sum, row) => sum + row.sloops, 0),
		};
	}

	private resources(folder: Folder, plans: Plan[], resourceRows: Map<string, ResourceUsageRow[]>, folderLimits: boolean): FolderResourceRow[]
	{
		const data = this.versionManager.activeVersionData();
		if (!data) {
			return [];
		}
		const limits = folderLimits ? folder.settings?.resourceLimits ?? {} : {};
		const disabled = new Set(folderLimits ? folder.settings?.disabledResources ?? [] : []);
		const perPlan = plans.map(plan => ({plan, rows: resourceRows.get(plan.id) ?? []}));

		return data.resources
			.map(className => data.searchItemByClassName(className))
			.filter((item): item is Item => item !== undefined)
			.sort((a, b) => a.name.localeCompare(b.name))
			.map(item => {
				const shares = perPlan
					.map(({plan, rows}) => this.share(plan, rows.find(row => row.item.className === item.className)?.used ?? 0))
					.filter(share => share.amount > 0);
				return {
					item,
					used: shares.reduce((sum, share) => sum + share.amount, 0),
					limit: folderLimits ? limits[item.className] ?? null : null,
					disabled: disabled.has(item.className),
					plans: shares,
				};
			});
	}

	private production(plans: Plan[]): FolderProductionRow[]
	{
		const rows = new Map<string, {item: Item; kind: ProductionKind; points: number; plans: PlanAmount[]}>();
		plans.forEach(plan => this.breakdown.production(plan).forEach(row => {
			const key = `${row.kind}:${row.item.className}`;
			const entry = rows.get(key) ?? {item: row.item, kind: row.kind, points: 0, plans: []};
			entry.plans.push(this.share(plan, row.amount));
			entry.points += row.points;
			rows.set(key, entry);
		}));
		return [...rows.values()]
			.map(entry => ({...entry, amount: entry.plans.reduce((sum, share) => sum + share.amount, 0)}))
			.sort((a, b) => ProductionKindOrder.compare(a.kind, b.kind) || a.item.name.localeCompare(b.item.name));
	}

	private buildings(plans: Plan[]): FolderBuildingRow[]
	{
		const rows = new Map<string, {key: string; name: string; icon: string | null; plans: PlanAmount[]}>();
		plans.forEach(plan => this.breakdown.buildingsRecursive(plan).forEach(row => {
			const entry = rows.get(row.key) ?? {key: row.key, name: row.name, icon: row.icon, plans: []};
			entry.plans.push(this.share(plan, row.machines));
			rows.set(row.key, entry);
		}));
		return [...rows.values()]
			.map(entry => ({...entry, machines: entry.plans.reduce((sum, share) => sum + share.amount, 0)}))
			.sort((a, b) => a.name.localeCompare(b.name));
	}

	private recipes(plans: Plan[]): FolderRecipeRow[]
	{
		const rows = new Map<string, {recipe: FolderRecipeRow['recipe']; plans: PlanAmount[]}>();
		plans.forEach(plan => this.breakdown.recipes(plan).forEach(row => {
			const entry = rows.get(row.recipe.className) ?? {recipe: row.recipe, plans: []};
			entry.plans.push(this.share(plan, row.machines));
			rows.set(row.recipe.className, entry);
		}));
		return [...rows.values()]
			.map(entry => ({...entry, machines: entry.plans.reduce((sum, share) => sum + share.amount, 0)}))
			.sort((a, b) => a.recipe.name.localeCompare(b.recipe.name));
	}

	private share(plan: Plan, amount: number): PlanAmount
	{
		return {planId: plan.id, name: this.planNames.displayName(plan), amount};
	}

}
