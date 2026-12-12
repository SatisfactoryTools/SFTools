import {Injectable, Signal, signal} from '@angular/core';
import {Observable, Subject} from 'rxjs';
import {GraphConnectToBlankRequest} from '@src/Components/Planner/GraphConnectToBlankRequest';
import {GraphEdgeAddRequest} from '@src/Components/Planner/GraphEdgeAddRequest';
import {GraphEdgeAmountRequest} from '@src/Components/Planner/GraphEdgeAmountRequest';
import {EdgeDoneRequest} from '@src/Components/Planner/EdgeDoneRequest';
import {FuelDisableRequest} from '@src/Components/Planner/FuelDisableRequest';
import {NodeClockRequest} from '@src/Components/Planner/NodeClockRequest';
import {NodeDoneRequest} from '@src/Components/Planner/NodeDoneRequest';
import {NodeLockRequest} from '@src/Components/Planner/NodeLockRequest';
import {NodeSplitRequest} from '@src/Components/Planner/NodeSplitRequest';
import {SubplanBuildCountRequest} from '@src/Components/Planner/SubplanBuildCountRequest';
import {SubplanSizingRequest} from '@src/Components/Planner/SubplanSizingRequest';
import {SubplanScaleRequest} from '@src/Components/Planner/SubplanScaleRequest';
import {BulkResetKind} from '@src/Model/Planner/BulkReset/BulkResetKind';
import {GraphEdge} from '@src/Model/Planner/Graph/GraphEdge';
import {GraphPoint} from '@src/Model/Planner/Graph/GraphPoint';
import {Node} from '@src/Model/Planner/Solver/Response/Node';
import {VersionManager} from '@src/Model/Data/VersionManager';
import {NotificationService} from '@src/Model/NotificationService';
import {EnabledRecipesResolver} from '@src/Model/Planner/EnabledRecipesResolver';
import {PlanManager} from '@src/Model/Planner/PlanManager';

/** Panels are created via ngComponentOutlet and cannot use output bindings, so their actions reach PlannerComponent through here. */
@Injectable()
export class PlannerActionsService
{

	private readonly calculateSubject = new Subject<void>();
	public readonly calculateRequests: Observable<void> = this.calculateSubject.asObservable();

	private readonly cancelSubject = new Subject<void>();
	public readonly cancelRequests: Observable<void> = this.cancelSubject.asObservable();

	private readonly nodeUpdateSubject = new Subject<Node>();
	public readonly nodeUpdateRequests: Observable<Node> = this.nodeUpdateSubject.asObservable();

	private readonly nodeLockSubject = new Subject<NodeLockRequest>();
	public readonly nodeLockRequests: Observable<NodeLockRequest> = this.nodeLockSubject.asObservable();

	private readonly nodeDoneSubject = new Subject<NodeDoneRequest>();
	public readonly nodeDoneRequests: Observable<NodeDoneRequest> = this.nodeDoneSubject.asObservable();

	private readonly nodeClockSubject = new Subject<NodeClockRequest>();
	public readonly nodeClockRequests: Observable<NodeClockRequest> = this.nodeClockSubject.asObservable();

	private readonly edgeDoneSubject = new Subject<EdgeDoneRequest>();
	public readonly edgeDoneRequests: Observable<EdgeDoneRequest> = this.edgeDoneSubject.asObservable();

	private readonly relayoutSubject = new Subject<void>();
	public readonly relayoutRequests: Observable<void> = this.relayoutSubject.asObservable();

	private readonly nodeAddSubject = new Subject<GraphPoint>();
	public readonly nodeAddRequests: Observable<GraphPoint> = this.nodeAddSubject.asObservable();

	private readonly edgeAddSubject = new Subject<GraphEdgeAddRequest>();
	public readonly edgeAddRequests: Observable<GraphEdgeAddRequest> = this.edgeAddSubject.asObservable();

	private readonly connectToBlankSubject = new Subject<GraphConnectToBlankRequest>();
	public readonly connectToBlankRequests: Observable<GraphConnectToBlankRequest> = this.connectToBlankSubject.asObservable();

	private readonly edgeDeleteSubject = new Subject<GraphEdge>();
	public readonly edgeDeleteRequests: Observable<GraphEdge> = this.edgeDeleteSubject.asObservable();

	private readonly edgeAmountSubject = new Subject<GraphEdgeAmountRequest>();
	public readonly edgeAmountRequests: Observable<GraphEdgeAmountRequest> = this.edgeAmountSubject.asObservable();

	private readonly nodeSplitSubject = new Subject<NodeSplitRequest>();
	public readonly nodeSplitRequests: Observable<NodeSplitRequest> = this.nodeSplitSubject.asObservable();

	private readonly nodeMergeSubject = new Subject<string[]>();
	public readonly nodeMergeRequests: Observable<string[]> = this.nodeMergeSubject.asObservable();

	private readonly nodeDeleteSubject = new Subject<string[]>();
	public readonly nodeDeleteRequests: Observable<string[]> = this.nodeDeleteSubject.asObservable();

	private readonly subplanCreateSubject = new Subject<GraphPoint>();
	public readonly subplanCreateRequests: Observable<GraphPoint> = this.subplanCreateSubject.asObservable();

	private readonly subplanConvertSubject = new Subject<string[]>();
	public readonly subplanConvertRequests: Observable<string[]> = this.subplanConvertSubject.asObservable();

	private readonly subplanUnpackSubject = new Subject<string>();
	public readonly subplanUnpackRequests: Observable<string> = this.subplanUnpackSubject.asObservable();

	private readonly subplanScaleSubject = new Subject<SubplanScaleRequest>();
	public readonly subplanScaleRequests: Observable<SubplanScaleRequest> = this.subplanScaleSubject.asObservable();

	private readonly subplanSizingSubject = new Subject<SubplanSizingRequest>();
	public readonly subplanSizingRequests: Observable<SubplanSizingRequest> = this.subplanSizingSubject.asObservable();

	private readonly subplanBuildCountSubject = new Subject<SubplanBuildCountRequest>();
	public readonly subplanBuildCountRequests: Observable<SubplanBuildCountRequest> = this.subplanBuildCountSubject.asObservable();

	private readonly bulkResetSubject = new Subject<BulkResetKind>();
	public readonly bulkResetRequests: Observable<BulkResetKind> = this.bulkResetSubject.asObservable();

	private readonly undoSubject = new Subject<void>();
	public readonly undoRequests: Observable<void> = this.undoSubject.asObservable();

	private readonly redoSubject = new Subject<void>();
	public readonly redoRequests: Observable<void> = this.redoSubject.asObservable();

	private readonly isCalculatingSignal = signal(false);
	public readonly isCalculating: Signal<boolean> = this.isCalculatingSignal.asReadonly();

	private readonly solveErrorSignal = signal<string | null>(null);
	public readonly solveError: Signal<string | null> = this.solveErrorSignal.asReadonly();

	private readonly solveErrorDetailSignal = signal<string | null>(null);
	public readonly solveErrorDetail: Signal<string | null> = this.solveErrorDetailSignal.asReadonly();

	public constructor(
		private readonly planManager: PlanManager,
		private readonly versionManager: VersionManager,
		private readonly enabledRecipes: EnabledRecipesResolver,
		private readonly notifications: NotificationService,
	)
	{
	}

	public requestCalculate(): void
	{
		this.calculateSubject.next();
	}

	public requestCancel(): void
	{
		this.cancelSubject.next();
	}

	public requestNodeUpdate(node: Node): void
	{
		this.nodeUpdateSubject.next(node);
	}

	public requestNodeLock(request: NodeLockRequest): void
	{
		this.nodeLockSubject.next(request);
	}

	public requestNodeDone(request: NodeDoneRequest): void
	{
		this.nodeDoneSubject.next(request);
	}

	public requestNodeClock(request: NodeClockRequest): void
	{
		this.nodeClockSubject.next(request);
	}

	public requestEdgeDone(request: EdgeDoneRequest): void
	{
		this.edgeDoneSubject.next(request);
	}

	public requestRelayout(): void
	{
		this.relayoutSubject.next();
	}

	public requestNodeAdd(position: GraphPoint): void
	{
		this.nodeAddSubject.next(position);
	}

	public requestEdgeAdd(request: GraphEdgeAddRequest): void
	{
		this.edgeAddSubject.next(request);
	}

	public requestConnectToBlank(request: GraphConnectToBlankRequest): void
	{
		this.connectToBlankSubject.next(request);
	}

	public requestEdgeDelete(edge: GraphEdge): void
	{
		this.edgeDeleteSubject.next(edge);
	}

	public requestEdgeAmount(request: GraphEdgeAmountRequest): void
	{
		this.edgeAmountSubject.next(request);
	}

	public requestNodeSplit(request: NodeSplitRequest): void
	{
		this.nodeSplitSubject.next(request);
	}

	public requestNodeMerge(nodeIds: string[]): void
	{
		this.nodeMergeSubject.next(nodeIds);
	}

	public requestNodeDelete(nodeIds: string[]): void
	{
		this.nodeDeleteSubject.next(nodeIds);
	}

	public requestSubplanCreate(position: GraphPoint): void
	{
		this.subplanCreateSubject.next(position);
	}

	public requestSubplanConvert(nodeIds: string[]): void
	{
		this.subplanConvertSubject.next(nodeIds);
	}

	public requestSubplanUnpack(nodeId: string): void
	{
		this.subplanUnpackSubject.next(nodeId);
	}

	public requestSubplanOpen(subplanId: string): void
	{
		if (this.planManager.findPlan(subplanId) !== null) {
			this.planManager.setActivePlan(subplanId);
		} else {
			this.notifications.show('This subplan no longer exists.');
		}
	}

	public requestSubplanScale(request: SubplanScaleRequest): void
	{
		this.subplanScaleSubject.next(request);
	}

	public requestSubplanSizing(request: SubplanSizingRequest): void
	{
		this.subplanSizingSubject.next(request);
	}

	public requestSubplanBuildCount(request: SubplanBuildCountRequest): void
	{
		this.subplanBuildCountSubject.next(request);
	}

	public requestRecipeDisable(recipeClassName: string): void
	{
		const settings = this.planManager.activeSettings();
		const data = this.versionManager.activeVersionData();
		if (!settings || !data) {
			return;
		}
		const enabled = this.enabledRecipes.resolve(settings, data);
		enabled.delete(recipeClassName);
		this.planManager.patchActiveSettings({enabledRecipes: [...enabled].sort()});
	}

	public requestMachineDisable(machineClassName: string): void
	{
		this.addToSortedList('disabledMachines', machineClassName);
	}

	public requestByproductDisable(itemClassName: string): void
	{
		this.addToSortedList('disabledByproducts', itemClassName);
	}

	public requestFuelDisable(request: FuelDisableRequest): void
	{
		const fuels = {...(this.planManager.activeSettings()?.enabledFuels ?? {})};
		const remaining = (fuels[request.generatorClassName] ?? []).filter(fuel => fuel !== request.fuelItemClassName);
		if (remaining.length > 0) {
			fuels[request.generatorClassName] = remaining;
		} else {
			delete fuels[request.generatorClassName];
		}
		this.setEnabledFuels(fuels);
	}

	public requestGeneratorDisable(generatorClassName: string): void
	{
		const fuels = {...(this.planManager.activeSettings()?.enabledFuels ?? {})};
		delete fuels[generatorClassName];
		this.setEnabledFuels(fuels);
	}

	public requestProductRemove(itemClassName: string): void
	{
		const plan = this.planManager.activePlan();
		if (!plan) {
			return;
		}
		this.planManager.setRequests(plan.id, plan.requests.filter(request => request.itemClassName !== itemClassName));
	}

	public requestResourceDisable(resourceClassName: string): void
	{
		this.addToSortedList('disabledResources', resourceClassName);
	}

	public requestInputRemove(itemClassName: string): void
	{
		const plan = this.planManager.activePlan();
		if (!plan) {
			return;
		}
		this.planManager.setInputs(plan.id, plan.inputs.filter(input => input.itemClassName !== itemClassName));
	}

	public requestBulkReset(kind: BulkResetKind): void
	{
		this.bulkResetSubject.next(kind);
	}

	public requestUndo(): void
	{
		this.undoSubject.next();
	}

	public requestRedo(): void
	{
		this.redoSubject.next();
	}

	public setCalculating(calculating: boolean): void
	{
		this.isCalculatingSignal.set(calculating);
	}

	public setSolveError(message: string | null, detail: string | null = null): void
	{
		this.solveErrorSignal.set(message);
		this.solveErrorDetailSignal.set(detail);
	}

	private addToSortedList(key: 'disabledMachines' | 'disabledByproducts' | 'disabledResources', className: string): void
	{
		const disabled = new Set(this.planManager.activeSettings()?.[key] ?? []);
		disabled.add(className);
		this.planManager.patchActiveSettings({[key]: [...disabled].sort()});
	}

	private setEnabledFuels(fuels: Record<string, string[]>): void
	{
		this.planManager.patchActiveSettings({enabledFuels: Object.keys(fuels).length > 0 ? fuels : undefined});
	}

}
