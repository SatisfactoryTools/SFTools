import {Injectable} from '@angular/core';
import {SharedPlanNode} from '@src/Model/API/Schema/Shares/SharedPlanNode';
import {SharePayload} from '@src/Model/API/Schema/Shares/SharePayload';
import {PlanFileRoot} from '@src/Model/PlanFiles/PlanFileRoot';
import {Folder} from '@src/Model/Planner/Folder';
import {Plan} from '@src/Model/Planner/Plan';
import {PlanSettingsNormalizer} from '@src/Model/Planner/PlanSettingsNormalizer';
import {ShareHydration} from '@src/Model/Shares/ShareHydration';
import {SharedPlanData} from '@src/Model/Shares/SharedPlanData';
import {PortableFolderNode} from '@src/Model/Shares/PortableFolderNode';
import {PortablePlanNode} from '@src/Model/Shares/PortablePlanNode';

/** Fresh ids even for read-only viewing: the originals would collide with the live plans when the sharer opens their own link. */
@Injectable({providedIn: 'root'})
export class SharePayloadHydrator
{

	public hydrate(payload: SharePayload): ShareHydration
	{
		return this.hydrateRoots([{type: payload.type, node: payload.root}]);
	}

	/** Hydrated under its ORIGINAL ids: the address bar, the active plan and the store must agree, and nothing can collide (an owner never gets here). */
	public hydrateLivePlan(root: SharedPlanNode): ShareHydration
	{
		return this.hydrateRoots([{type: 'plan', node: root}], false);
	}

	public hydratePlanCopy(root: SharedPlanNode): ShareHydration
	{
		return this.hydrateRoots([{type: 'plan', node: root}]);
	}

	public hydrateRoots(roots: readonly PlanFileRoot[], fresh = true): ShareHydration
	{
		const idMap = new Map<string, string>();
		roots.forEach(root => root.type === 'folder'
			? this.mapFolderIds(root.node as PortableFolderNode, idMap)
			: this.mapPlanIds(root.node as PortablePlanNode, idMap, fresh));

		const folders: Folder[] = [];
		const plans: Plan[] = [];
		roots.forEach(root => root.type === 'folder'
			? this.copyFolder(root.node as PortableFolderNode, null, idMap, folders, plans)
			: this.copyPlan(root.node as PortablePlanNode, null, null, idMap, plans));

		return {folders, plans, idMap};
	}

	private mapFolderIds(node: PortableFolderNode, idMap: Map<string, string>): void
	{
		idMap.set(node.id, crypto.randomUUID());
		node.children.forEach(child => this.mapFolderIds(child, idMap));
		node.plans.forEach(plan => this.mapPlanIds(plan, idMap));
	}

	private mapPlanIds(node: PortablePlanNode, idMap: Map<string, string>, fresh = true): void
	{
		idMap.set(node.id, fresh ? crypto.randomUUID() : node.id);
		node.subplans.forEach(sub => this.mapPlanIds(sub, idMap, fresh));
	}

	private copyFolder(
		node: PortableFolderNode,
		parentId: string | null,
		idMap: Map<string, string>,
		folders: Folder[],
		plans: Plan[],
	): void
	{
		let data: {settings?: Folder['settings']; fixedGroups?: Folder['fixedGroups']; resourcePool?: boolean; order?: number} = {};
		try {
			data = JSON.parse(node.data) as typeof data;
		} catch {
			// malformed data - treat as inheriting
		}
		folders.push({
			id: idMap.get(node.id)!,
			name: node.name,
			parentId,
			settings: data.settings ? PlanSettingsNormalizer.normalize(data.settings) : null,
			fixedGroups: data.settings ? data.fixedGroups ?? [] : [],
			resourcePool: data.resourcePool ?? false,
			order: data.order,
			revision: null,
		});
		node.children.forEach(child => this.copyFolder(child, idMap.get(node.id)!, idMap, folders, plans));
		node.plans.forEach(plan => this.copyPlan(plan, idMap.get(node.id)!, null, idMap, plans));
	}

	private copyPlan(
		node: PortablePlanNode,
		folderId: string | null,
		parentPlanId: string | null,
		idMap: Map<string, string>,
		plans: Plan[],
	): void
	{
		let data: SharedPlanData = {};
		try {
			data = JSON.parse(node.data) as SharedPlanData;
		} catch {
			// malformed data - copy an empty plan shell
		}
		const id = idMap.get(node.id)!;
		plans.push({
			id,
			name: node.name,
			folderId,
			parentPlanId,
			settings: PlanSettingsNormalizer.normalize({
				...data.settings,
				calculationMode: data.settings?.calculationMode ?? 'automatic',
			}),
			requests: data.requests ?? [],
			inputs: data.inputs ?? [],
			graph: this.remapGraph(data.graph ?? null, idMap),
			metadata: {
				graphDirty: data.metadata?.graphDirty ?? false,
				achievedMaximums: data.metadata?.achievedMaximums,
				recalculationNeeded: data.metadata?.recalculationNeeded,
				calculationFailure: data.metadata?.calculationFailure,
			},
			iconClassName: data.iconClassName,
			autoName: data.autoName,
			autoIcon: data.autoIcon,
			order: data.order,
			revision: null,
		});
		node.subplans.forEach(sub => this.copyPlan(sub, null, id, idMap, plans));
	}

	private remapGraph(graph: Plan['graph'], idMap: Map<string, string>): Plan['graph']
	{
		if (graph === null || !Array.isArray(graph.nodes)) {
			return graph;
		}
		return {
			...graph,
			nodes: graph.nodes.map(node => {
				const subplanId = (node as unknown as {subplanId?: string}).subplanId;
				if (typeof subplanId === 'string' && idMap.has(subplanId)) {
					return {...node, subplanId: idMap.get(subplanId)!} as unknown as typeof node;
				}
				return node;
			}),
		};
	}

}
