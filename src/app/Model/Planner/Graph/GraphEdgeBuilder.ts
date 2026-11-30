import {Injectable} from '@angular/core';
import {KeyedGroups} from '@src/Model/KeyedGroups';
import {GraphEdge} from '@src/Model/Planner/Graph/GraphEdge';
import {Node} from '@src/Model/Planner/Solver/Response/Node';

@Injectable({providedIn: 'root'})
export class GraphEdgeBuilder
{

	/** Resets the IO bookkeeping first: the nodes may already have had their edges built once. */
	public build(nodes: Node[], priorEdges: GraphEdge[] = []): GraphEdge[]
	{
		nodes.forEach(node => {
			node.inputs.forEach(io => io.reset());
			node.outputs.forEach(io => io.reset());
		});

		const outputsByItem = KeyedGroups.group(nodes.flatMap(node => node.outputs.map(io => ({nodeId: node.id, io}))), entry => entry.io.item.className);
		const inputsByItem = KeyedGroups.group(nodes.flatMap(node => node.inputs.map(io => ({nodeId: node.id, io}))), entry => entry.io.item.className);

		const edges: GraphEdge[] = [];

		priorEdges.forEach(prior => {
			const outputs = (outputsByItem.get(prior.itemClassName) ?? []).filter(o => o.nodeId === prior.sourceId);
			const inputs = (inputsByItem.get(prior.itemClassName) ?? []).filter(i => i.nodeId === prior.targetId);
			let amount = 0;
			outputs.forEach(out => {
				inputs.forEach(inp => {
					const take = Math.min(out.io.remaining, inp.io.remaining);
					out.io.remaining -= take;
					inp.io.remaining -= take;
					amount += take;
				});
			});
			if (amount > 1e-6) {
				edges.push({sourceId: prior.sourceId, targetId: prior.targetId, itemClassName: prior.itemClassName, amount, done: false});
			}
		});

		for (const [itemClassName, outputs] of outputsByItem) {
			const inputs = inputsByItem.get(itemClassName);
			if (!inputs) continue;

			outputs.sort((a, b) => b.io.remaining - a.io.remaining);
			inputs.sort((a, b) => b.io.remaining - a.io.remaining);

			let i = 0;
			let j = 0;
			while (i < outputs.length && j < inputs.length) {
				const out = outputs[i];
				const inp = inputs[j];
				if (out.io.isDepleted()) {
					i++;
					continue;
				}
				if (inp.io.isDepleted()) {
					j++;
					continue;
				}
				const amount = Math.min(out.io.remaining, inp.io.remaining);

				edges.push({
					sourceId: out.nodeId,
					targetId: inp.nodeId,
					itemClassName,
					amount,
					done: false,
				});

				out.io.remaining -= amount;
				inp.io.remaining -= amount;

				if (out.io.isDepleted()) i++;
				if (inp.io.isDepleted()) j++;
			}
		}

		return edges;
	}

}
