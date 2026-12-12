import {ChangeDetectionStrategy, Component, Signal, computed, signal} from '@angular/core';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {faSort, faSortDown, faSortUp} from '@fortawesome/free-solid-svg-icons';
import {GameIconComponent} from '@src/Components/Common/GameIconComponent';
import {InfoNoteComponent} from '@src/Components/Common/InfoNoteComponent';
import {PowerDrawComponent} from '@src/Components/Common/PowerDrawComponent';
import {AppTooltipDirective} from '@src/Components/Common/AppTooltipDirective';
import {FolderPlansColumn} from '@src/Components/Planner/Panels/Results/FolderPlans/FolderPlansColumn';
import {FolderPlansSortKey} from '@src/Components/Planner/Panels/Results/FolderPlans/FolderPlansSortKey';
import {VersionManager} from '@src/Model/Data/VersionManager';
import {FolderOverviewService} from '@src/Model/Planner/Breakdown/FolderOverviewService';
import {FolderPlanRow} from '@src/Model/Planner/Breakdown/FolderPlanRow';
import {ResourceUsageRow} from '@src/Model/Planner/Breakdown/ResourceUsageRow';
import {PlanManager} from '@src/Model/Planner/PlanManager';
import {SpecialClasses} from '@src/Model/Planner/SpecialClasses';
import {RateFormatter} from '@src/Model/RateFormatter';

/** Results › Plans for an open folder: one row per plan, to compare them side by side. */
@Component({
	selector: 'folder-plans',
	templateUrl: './FolderPlansComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [FaIconComponent, GameIconComponent, InfoNoteComponent, PowerDrawComponent, AppTooltipDirective],
	styles: `
		:host { display: block; padding: 0.5rem; }
		.sort-button { background: none; border: 0; padding: 0; color: inherit; font-weight: inherit; white-space: nowrap; }
		.sort-button:hover { color: #fff; }
		.sort-icon { font-size: 0.75em; margin-left: 0.25rem; opacity: 0.6; }
		.sort-button.sorted .sort-icon { opacity: 1; color: #f0ad4e; }
		.resource-list { display: flex; flex-wrap: wrap; gap: 0.15rem 0.6rem; }
		.resource { display: inline-flex; align-items: center; gap: 0.25rem; white-space: nowrap; }
		.made { display: block; font-size: 0.8em; }
		.plan-link { color: #fff; cursor: pointer; text-decoration: none; }
		.plan-link:hover { text-decoration: underline; }
		.sort-select { display: none; }
		@container panel (max-width: 600px) {
			.sort-select { display: flex; }
		}
	`,
})
export class FolderPlansComponent
{

	private static readonly TOP_RESOURCES = 3;

	public readonly faSort = faSort;
	public readonly faSortDown = faSortDown;
	public readonly faSortUp = faSortUp;

	public readonly columns: readonly FolderPlansColumn[] = [
		{key: 'name', label: 'Plan', numeric: false},
		{key: 'power', label: 'Power', numeric: true},
		{key: 'buildings', label: 'Buildings', numeric: true},
		{key: 'sloops', label: 'Sloops', numeric: true},
		{key: 'shards', label: 'Shards', numeric: true},
	];

	private readonly sortSignal = signal<{key: FolderPlansSortKey; descending: boolean}>({key: 'order', descending: false});
	public readonly sort = this.sortSignal.asReadonly();

	private readonly rowsSignal: Signal<FolderPlanRow[]> = computed(() => {
		const folder = this.planManager.activeFolder();
		return folder ? this.overview.overview(folder).plans : [];
	});

	public readonly rows: Signal<FolderPlanRow[]> = computed(() => {
		const {key, descending} = this.sortSignal();
		const rows = [...this.rowsSignal()];
		if (key === 'order') {
			return rows;
		}
		const value = (row: FolderPlanRow): number | string => {
			switch (key) {
				case 'name': return row.name.toLocaleLowerCase();
				case 'power': return row.consumption.average;
				case 'buildings': return row.buildings;
				case 'sloops': return row.sloops;
				case 'shards': return row.shards;
			}
		};
		rows.sort((a, b) => {
			const left = value(a);
			const right = value(b);
			const order = typeof left === 'string' ? left.localeCompare(right as string) : left - (right as number);
			return descending ? -order : order;
		});
		return rows;
	});

	public readonly sloopIcon = computed(() => this.versionManager.activeVersionData()?.iconForClassName(SpecialClasses.SomersloopItem) ?? null);
	public readonly shardIcon = computed(() => this.versionManager.activeVersionData()?.iconForClassName(SpecialClasses.PowerShardItem) ?? null);

	public constructor(
		private readonly planManager: PlanManager,
		private readonly overview: FolderOverviewService,
		private readonly versionManager: VersionManager,
		public readonly rateFormatter: RateFormatter,
	)
	{
	}

	/** Numbers start with the biggest first; a third click goes back to the list order. */
	public sortBy(column: FolderPlansColumn): void
	{
		const current = this.sortSignal();
		if (current.key !== column.key) {
			this.sortSignal.set({key: column.key, descending: column.numeric});
		} else if (current.descending === column.numeric) {
			this.sortSignal.set({key: column.key, descending: !column.numeric});
		} else {
			this.sortSignal.set({key: 'order', descending: false});
		}
	}

	public sortFromSelect(value: string): void
	{
		const [key, direction] = value.split(':');
		this.sortSignal.set({key: key as FolderPlansSortKey, descending: direction === 'desc'});
	}

	public ariaSort(column: FolderPlansColumn): string | null
	{
		const sort = this.sortSignal();
		if (sort.key !== column.key) {
			return null;
		}
		return sort.descending ? 'descending' : 'ascending';
	}

	public sortIcon(column: FolderPlansColumn): typeof faSort
	{
		const sort = this.sortSignal();
		return sort.key !== column.key ? faSort : sort.descending ? faSortDown : faSortUp;
	}

	public topResources(row: FolderPlanRow): ResourceUsageRow[]
	{
		return row.resources.slice(0, FolderPlansComponent.TOP_RESOURCES);
	}

	public moreResources(row: FolderPlanRow): string
	{
		return row.resources.slice(FolderPlansComponent.TOP_RESOURCES)
			.map(resource => `${resource.item.name} ${this.rateFormatter.rate(resource.used, resource.item)}`)
			.join(', ');
	}

	public openPlan(planId: string): void
	{
		this.planManager.setActivePlan(planId);
	}

}
