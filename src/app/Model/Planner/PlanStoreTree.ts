import {Folder} from '@src/Model/Planner/Folder';
import {Graph} from '@src/Model/Planner/Graph/Graph';
import {RawGraphReader} from '@src/Model/Planner/Graph/RawGraphReader';
import {Plan} from '@src/Model/Planner/Plan';
import {PlanSettings} from '@src/Model/Planner/PlanSettings';
import {PlanStore} from '@src/Model/Planner/PlanStore';
import {PlanTree} from '@src/Model/Planner/PlanTree';
import {PlanTreeFolder} from '@src/Model/Planner/PlanTreeFolder';
import {PlanTreePlan} from '@src/Model/Planner/PlanTreePlan';
import {SettingsGroups} from '@src/Model/Planner/SettingsGroups';

export class PlanStoreTree
{

	private static readonly NEW_NODE_GAP = 200;
	private static readonly CLONED_NODE_OFFSET = 60;

	public static build(store: PlanStore): PlanTree
	{
		const rootFolders = store.folders
			.filter(f => f.parentId === null)
			.sort(PlanStoreTree.bySiblingOrder)
			.map(f => PlanStoreTree.folderNode(store, f.id));
		const rootPlans = store.plans
			.filter(p => p.folderId === null && p.parentPlanId === null)
			.sort(PlanStoreTree.bySiblingOrder)
			.map(p => PlanStoreTree.planNode(store, p));
		return {rootFolders, rootPlans, entries: PlanStoreTree.mixed(rootFolders, rootPlans)};
	}

	private static planNode(store: PlanStore, plan: Plan): PlanTreePlan
	{
		return {
			plan,
			subplans: store.plans
				.filter(p => p.parentPlanId === plan.id)
				.sort(PlanStoreTree.bySiblingOrder)
				.map(p => PlanStoreTree.planNode(store, p)),
		};
	}

	private static folderNode(store: PlanStore, folderId: string): PlanTreeFolder
	{
		const folder = store.folders.find(f => f.id === folderId)!;
		const children = store.folders
			.filter(f => f.parentId === folderId)
			.sort(PlanStoreTree.bySiblingOrder)
			.map(f => PlanStoreTree.folderNode(store, f.id));
		const plans = store.plans
			.filter(p => p.folderId === folderId && p.parentPlanId === null)
			.sort(PlanStoreTree.bySiblingOrder)
			.map(p => PlanStoreTree.planNode(store, p));
		return {folder, children, plans, entries: PlanStoreTree.mixed(children, plans)};
	}

	private static mixed(folders: PlanTreeFolder[], plans: PlanTreePlan[]): (PlanTreeFolder | PlanTreePlan)[]
	{
		const byId = new Map<string, PlanTreeFolder | PlanTreePlan>();
		folders.forEach(node => byId.set(node.folder.id, node));
		plans.forEach(node => byId.set(node.plan.id, node));
		return [...folders.map(node => node.folder), ...plans.map(node => node.plan)]
			.sort(PlanStoreTree.byMixedSiblingOrder)
			.map(item => byId.get(item.id)!);
	}

	/** Tree order, which batch recalculation relies on. */
	public static innerPlans(tree: PlanTree, folderId: string): Plan[]
	{
		const root = PlanStoreTree.findFolder(tree.rootFolders, folderId);
		const result: Plan[] = [];
		if (root) {
			PlanStoreTree.collectFolderPlans(root, result);
		}
		return result;
	}

	private static findFolder(nodes: PlanTreeFolder[], folderId: string): PlanTreeFolder | null
	{
		for (const node of nodes) {
			if (node.folder.id === folderId) {
				return node;
			}
			const nested = PlanStoreTree.findFolder(node.children, folderId);
			if (nested) {
				return nested;
			}
		}
		return null;
	}

	private static collectFolderPlans(node: PlanTreeFolder, result: Plan[]): void
	{
		node.children.forEach(child => PlanStoreTree.collectFolderPlans(child, result));
		node.plans.forEach(plan => PlanStoreTree.collectPlans(plan, result));
	}

	private static collectPlans(node: PlanTreePlan, result: Plan[]): void
	{
		result.push(node.plan);
		node.subplans.forEach(subplan => PlanStoreTree.collectPlans(subplan, result));
	}

	public static bySiblingOrder(a: {order?: number; name: string}, b: {order?: number; name: string}): number
	{
		const orderA = a.order ?? Number.POSITIVE_INFINITY;
		const orderB = b.order ?? Number.POSITIVE_INFINITY;
		return orderA - orderB || a.name.localeCompare(b.name);
	}

	private static byMixedSiblingOrder(a: Folder | Plan, b: Folder | Plan): number
	{
		const orderA = a.order ?? Number.POSITIVE_INFINITY;
		const orderB = b.order ?? Number.POSITIVE_INFINITY;
		return orderA - orderB
			|| (PlanStoreTree.isFolder(a) ? 0 : 1) - (PlanStoreTree.isFolder(b) ? 0 : 1)
			|| a.name.localeCompare(b.name);
	}

	private static isFolder(item: Folder | Plan): item is Folder
	{
		return 'parentId' in item;
	}

	public static orderedPlans(store: PlanStore, folderId: string | null, parentPlanId: string | null): Plan[]
	{
		return store.plans
			.filter(p => parentPlanId === null
				? p.parentPlanId === null && p.folderId === folderId
				: p.parentPlanId === parentPlanId)
			.sort(PlanStoreTree.bySiblingOrder);
	}

	public static orderedEntries(store: PlanStore, folderId: string | null): (Folder | Plan)[]
	{
		return [
			...store.folders.filter(f => f.parentId === folderId),
			...store.plans.filter(p => p.parentPlanId === null && p.folderId === folderId),
		].sort(PlanStoreTree.byMixedSiblingOrder);
	}

	public static withEntries(store: PlanStore, entries: (Folder | Plan)[]): PlanStore
	{
		const folders = new Map(entries.filter(PlanStoreTree.isFolder).map(f => [f.id, f]));
		const plans = new Map(entries.filter((e): e is Plan => !PlanStoreTree.isFolder(e)).map(p => [p.id, p]));
		return {
			...store,
			folders: store.folders.map(f => folders.get(f.id) ?? f),
			plans: store.plans.map(p => plans.get(p.id) ?? p),
		};
	}

	public static withOrders<T extends {order?: number}>(items: T[]): T[]
	{
		return items.map((item, order) => ({...item, order}));
	}

	// New folders and plans go first: siblings without an order sort last, so "first" is the only spot reachable
	// without rewriting every sibling, and it is where the name input row is shown.
	public static firstOrder(siblings: readonly {order?: number}[]): number
	{
		const orders = siblings.map(s => s.order).filter((o): o is number => o !== undefined);
		return orders.length > 0 ? Math.min(...orders) - 1 : 0;
	}

	public static nextOrder(siblings: readonly {order?: number}[]): number | undefined
	{
		const orders = siblings.map(s => s.order).filter((o): o is number => o !== undefined);
		return orders.length > 0 ? Math.max(...orders) + 1 : undefined;
	}

	public static collectDescendantIds(folderId: string, folders: readonly Folder[]): string[]
	{
		const direct = folders.filter(f => f.parentId === folderId).map(f => f.id);
		return direct.flatMap(id => [id, ...PlanStoreTree.collectDescendantIds(id, folders)]);
	}

	public static collectDescendantPlanIds(planId: string, plans: readonly Plan[]): string[]
	{
		const direct = plans.filter(p => p.parentPlanId === planId).map(p => p.id);
		return direct.flatMap(id => [id, ...PlanStoreTree.collectDescendantPlanIds(id, plans)]);
	}

	public static topLevelFolderIdOf(plan: Plan, plans: readonly Plan[]): string | null
	{
		const seen = new Set<string>();
		let current: Plan | undefined = plan;
		while (current && current.parentPlanId !== null && !seen.has(current.id)) {
			seen.add(current.id);
			current = plans.find(p => p.id === current!.parentPlanId);
		}
		return current?.folderId ?? null;
	}

	public static fixedFolderForFolderIn(folders: readonly Folder[], folderId: string | null): Folder | null
	{
		const seen = new Set<string>();
		let id = folderId;
		while (id !== null && !seen.has(id)) {
			seen.add(id);
			const folder = folders.find(f => f.id === id);
			if (!folder) {
				return null;
			}
			if (folder.fixedGroups.length > 0) {
				return folder;
			}
			id = folder.parentId;
		}
		return null;
	}

	public static placeRoot(store: PlanStore, subtree: PlanStore, root: {id: string; type: 'plan' | 'folder'}, folderId: string | null): PlanStore
	{
		const order = PlanStoreTree.nextOrder(PlanStoreTree.orderedEntries(store, folderId));
		if (root.type === 'folder') {
			return {
				folders: subtree.folders.map(f => f.id === root.id ? {...f, parentId: folderId, order} : f),
				plans: subtree.plans,
			};
		}
		return {
			folders: subtree.folders,
			plans: subtree.plans.map(p => p.id === root.id ? {...p, folderId, parentPlanId: null, order} : p),
		};
	}

	public static extractSubtree(store: PlanStore, id: string, type: 'plan' | 'folder'): {moved: PlanStore; rest: PlanStore}
	{
		const folderIds = new Set<string>();
		const planIds = new Set<string>();

		if (type === 'folder') {
			folderIds.add(id);
			PlanStoreTree.collectDescendantIds(id, store.folders).forEach(fid => folderIds.add(fid));
			store.plans
				.filter(p => p.folderId !== null && folderIds.has(p.folderId))
				.forEach(p => {
					planIds.add(p.id);
					PlanStoreTree.collectDescendantPlanIds(p.id, store.plans).forEach(sp => planIds.add(sp));
				});
		} else {
			planIds.add(id);
			PlanStoreTree.collectDescendantPlanIds(id, store.plans).forEach(sp => planIds.add(sp));
		}

		const movedFolders = store.folders
			.filter(f => folderIds.has(f.id))
			.map(f => f.id === id ? {...f, parentId: null} : f);
		const movedPlans = store.plans
			.filter(p => planIds.has(p.id))
			.map(p => p.id === id ? {...p, folderId: null, parentPlanId: null} : p);

		return {
			moved: {folders: movedFolders, plans: movedPlans},
			rest: {
				folders: store.folders.filter(f => !folderIds.has(f.id)),
				plans: store.plans.filter(p => !planIds.has(p.id)),
			},
		};
	}

	public static copyTree(folders: readonly Folder[], plans: readonly Plan[]): {folders: Folder[]; plans: Plan[]; idMap: Map<string, string>}
	{
		const idMap = new Map<string, string>();
		folders.forEach(f => idMap.set(f.id, crypto.randomUUID()));
		plans.forEach(p => idMap.set(p.id, crypto.randomUUID()));
		return {
			idMap,
			folders: folders.map(f => ({
				...f,
				id: idMap.get(f.id)!,
				parentId: PlanStoreTree.remap(f.parentId, idMap),
				settings: f.settings ? PlanStoreTree.cloneSettings(f.settings) : null,
				fixedGroups: [...f.fixedGroups],
				revision: null,
			})),
			plans: plans.map(p => ({
				...p,
				id: idMap.get(p.id)!,
				folderId: PlanStoreTree.remap(p.folderId, idMap),
				parentPlanId: PlanStoreTree.remap(p.parentPlanId, idMap),
				settings: PlanStoreTree.cloneSettings(p.settings),
				requests: structuredClone(p.requests),
				inputs: structuredClone(p.inputs),
				graph: PlanStoreTree.copyGraph(p.graph, idMap),
				metadata: structuredClone(p.metadata),
				revision: null,
			})),
		};
	}

	private static remap(ref: string | null, idMap: Map<string, string>): string | null
	{
		return ref === null ? null : idMap.get(ref) ?? ref;
	}

	/** Stays raw JSON; the planner revives it on demand. */
	private static copyGraph(graph: Graph | null, idMap: Map<string, string>): Graph | null
	{
		if (graph === null) {
			return null;
		}
		const raw = JSON.parse(JSON.stringify(graph)) as Graph;
		return {
			...raw,
			nodes: RawGraphReader.nodes(raw).map(node => typeof node.subplanId === 'string' && idMap.has(node.subplanId)
				? {...node, subplanId: idMap.get(node.subplanId)!}
				: node) as unknown as Graph['nodes'],
		};
	}

	public static cloneSettings(settings: PlanSettings): PlanSettings
	{
		return {...structuredClone(settings), calculationMode: settings.calculationMode ?? 'automatic'};
	}

	public static pushFixedSettings(store: PlanStore, folder: Folder, onlyPlanIds: ReadonlySet<string> | null): PlanStore
	{
		if (folder.settings === null || folder.fixedGroups.length === 0) {
			return store;
		}
		const folderIds = new Set([folder.id, ...PlanStoreTree.collectDescendantIds(folder.id, store.folders)]);
		const inner = new Set(store.plans
			.filter(p => p.parentPlanId === null && p.folderId !== null && folderIds.has(p.folderId))
			.flatMap(p => [p.id, ...PlanStoreTree.collectDescendantPlanIds(p.id, store.plans)]));
		return {
			...store,
			plans: store.plans.map(plan => {
				if (!inner.has(plan.id) || (onlyPlanIds !== null && !onlyPlanIds.has(plan.id))) {
					return plan;
				}
				if (!SettingsGroups.differ(plan.settings, folder.settings!, folder.fixedGroups)) {
					return plan;
				}
				return {
					...plan,
					settings: SettingsGroups.apply(plan.settings, folder.settings!, folder.fixedGroups),
					metadata: plan.graph
						? {...plan.metadata, recalculationNeeded: true}
						: plan.metadata,
				};
			}),
		};
	}

	/** Copies the parent's values down the subplan tree into every group a subplan takes from its parent. */
	public static pushParentSettings(store: PlanStore, parentId: string, seen: Set<string> = new Set()): PlanStore
	{
		if (seen.has(parentId)) {
			return store;
		}
		seen.add(parentId);
		const parent = store.plans.find(p => p.id === parentId);
		if (!parent) {
			return store;
		}
		let next = store;
		store.plans.filter(p => p.parentPlanId === parentId).forEach(child => {
			const groups = SettingsGroups.parentGroupsOf(child);
			if (groups.length > 0 && SettingsGroups.differFromParent(child.settings, parent.settings, groups)) {
				const updated: Plan = {
					...child,
					settings: SettingsGroups.applyFromParent(child.settings, parent.settings, groups),
					metadata: child.graph ? {...child.metadata, recalculationNeeded: true} : child.metadata,
				};
				next = {...next, plans: next.plans.map(p => p.id === child.id ? updated : p)};
			}
			next = PlanStoreTree.pushParentSettings(next, child.id, seen);
		});
		return next;
	}

	public static contentDiffers(plan: Plan, snapshot: Plan): boolean
	{
		return JSON.stringify(plan.graph) !== JSON.stringify(snapshot.graph)
			|| JSON.stringify(plan.requests) !== JSON.stringify(snapshot.requests)
			|| JSON.stringify(plan.inputs) !== JSON.stringify(snapshot.inputs);
	}

	/** Handles hydrated and raw-JSON graphs alike. */
	public static scrubSubplanNodes(plans: Plan[], deletedPlanIds: Set<string>): {plans: Plan[]; scrubbedIds: string[]}
	{
		const scrubbedIds: string[] = [];
		const result = plans.map(plan => {
			if (!plan.graph) {
				return plan;
			}
			const nodeIds = new Set(RawGraphReader.subplanNodes(plan.graph)
				.filter(node => deletedPlanIds.has(node.subplanId!))
				.map(node => node.id));
			if (nodeIds.size === 0) {
				return plan;
			}
			scrubbedIds.push(plan.id);
			return {
				...plan,
				graph: {
					nodes: plan.graph.nodes.filter(node => !nodeIds.has(node.id)),
					edges: plan.graph.edges.filter(edge => !nodeIds.has(edge.sourceId) && !nodeIds.has(edge.targetId)),
				},
				metadata: {...plan.metadata, graphDirty: true},
			};
		});
		return {plans: result, scrubbedIds};
	}

	public static scrubSubplanNodesIn(store: PlanStore, planId: string, subplanIds: Set<string>): PlanStore
	{
		const target = store.plans.find(p => p.id === planId);
		if (!target) {
			return store;
		}
		const scrubbed = PlanStoreTree.scrubSubplanNodes([target], subplanIds);
		return {...store, plans: store.plans.map(p => p.id === planId ? scrubbed.plans[0] : p)};
	}

	/** The node's IO is filled in from the subplan's graph on the parent's next render. */
	public static withSubplanNode(store: PlanStore, parentPlanId: string, subplanId: string, name: string, besideSubplanId: string | null): PlanStore
	{
		const parent = store.plans.find(p => p.id === parentPlanId);
		if (!parent) {
			return store;
		}
		// Raw JSON throughout: a half hydrated, half raw graph cannot be revived.
		const graph = parent.graph ? JSON.parse(JSON.stringify(parent.graph)) as Graph : {nodes: [], edges: []};
		const node = {
			type: 'subplan',
			id: crypto.randomUUID(),
			subplanId,
			name,
			buildCount: 1,
			inputs: [],
			outputs: [],
			locked: true,
			...PlanStoreTree.freeSubplanNodeSpot(graph, besideSubplanId),
		} as unknown as Graph['nodes'][number];
		const updated: Plan = {
			...parent,
			graph: {nodes: [...graph.nodes, node], edges: graph.edges},
			metadata: {...parent.metadata, graphDirty: true},
		};
		return {...store, plans: store.plans.map(p => p.id === parentPlanId ? updated : p)};
	}

	private static freeSubplanNodeSpot(graph: Graph, besideSubplanId: string | null): {x: number; y: number}
	{
		const positions = RawGraphReader.nodes(graph);
		if (besideSubplanId !== null) {
			const original = RawGraphReader.subplanNodes(graph, besideSubplanId)[0];
			if (original) {
				return {x: (original.x ?? 0) + PlanStoreTree.CLONED_NODE_OFFSET, y: (original.y ?? 0) + PlanStoreTree.CLONED_NODE_OFFSET};
			}
		}
		if (positions.length === 0) {
			return {x: 0, y: 0};
		}
		return {
			x: Math.min(...positions.map(node => node.x ?? 0)),
			y: Math.max(...positions.map(node => node.y ?? 0)) + PlanStoreTree.NEW_NODE_GAP,
		};
	}

}
