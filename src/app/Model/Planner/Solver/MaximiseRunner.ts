import {Injectable} from '@angular/core';
import {Observable} from 'rxjs';
import {Data} from '@src/Model/Data/Data';
import {Item} from '@src/Model/Data/Entities/Item';
import {GroupingModeResolver} from '@src/Model/Planner/GroupingModeResolver';
import {Plan} from '@src/Model/Planner/Plan';
import {SpecialClasses} from '@src/Model/Planner/SpecialClasses';
import {HighsSolution} from '@src/Model/Planner/Solver/HighsSolution';
import {ProductionLpWriter} from '@src/Model/Planner/Solver/Lp/ProductionLpWriter';
import {MaximiseLeftovers} from '@src/Model/Planner/Solver/MaximiseLeftovers';
import {ProductionSolutionReader} from '@src/Model/Planner/Solver/ProductionSolutionReader';
import {InputSource} from '@src/Model/Planner/Solver/Request/InputSource';
import {MaximiseTarget} from '@src/Model/Planner/Solver/Request/MaximiseTarget';
import {SolverRequest} from '@src/Model/Planner/Solver/Request/SolverRequest';
import {SubplanBlock} from '@src/Model/Planner/Solver/Request/SubplanBlock';
import {Node} from '@src/Model/Planner/Solver/Response/Node';
import {SolverResponse} from '@src/Model/Planner/Solver/Response/SolverResponse';
import {SolveOptions} from '@src/Model/Planner/Solver/SolveOptions';
import {SolveRunHandle} from '@src/Model/Planner/Solver/SolveRunHandle';
import {SolverRequestBuilder} from '@src/Model/Planner/Solver/SolverRequestBuilder';
import {SolverService} from '@src/Model/Planner/Solver/SolverService';
import {SolveSettingsError} from '@src/Model/Planner/Solver/SolveSettingsError';

@Injectable({providedIn: 'root'})
export class MaximiseRunner
{

	private static readonly EPSILON = 0.001;
	private static readonly TIME_LIMIT_STATUS = 'Time limit reached';

	public constructor(
		private readonly solver: SolverService,
		private readonly writer: ProductionLpWriter,
		private readonly reader: ProductionSolutionReader,
		private readonly requests: SolverRequestBuilder,
		private readonly groupingModes: GroupingModeResolver,
	)
	{
	}

	public run(plan: Plan, data: Data, base: SolverRequest, maximise: MaximiseTarget, lockedNodes: Node[]): Observable<SolverResponse>
	{
		return new Observable<SolverResponse>(subscriber => {
			const run: SolveRunHandle = {cancelled: false, cancelCurrent: null};
			this.rounds(plan, data, base, maximise, lockedNodes, run)
				.then(response => {
					subscriber.next(response);
					subscriber.complete();
				})
				.catch((err: unknown) => {
					if (!run.cancelled) {
						subscriber.error(err);
					}
				});
			return () => {
				run.cancelled = true;
				run.cancelCurrent?.();
			};
		});
	}

	private async rounds(
		plan: Plan,
		data: Data,
		base: SolverRequest,
		maximise: MaximiseTarget,
		lockedNodes: Node[],
		run: SolveRunHandle,
	): Promise<SolverResponse>
	{
		const epsilon = MaximiseRunner.EPSILON;
		const specialKey = maximise.category === 'power' ? SpecialClasses.PowerTarget : SpecialClasses.SinkPointsTarget;
		const achieved: Record<string, number> = {};
		maximise.items.forEach(item => achieved[item.className] = 0);
		if (maximise.category !== 'items') {
			achieved[specialKey] = 0;
		}

		const merged = new Map<string, number>();
		let left: MaximiseLeftovers = {
			limits: {...base.resourceLimits},
			inputs: base.inputs.map(input => ({...input})),
			carries: new Map<string, number>(),
			sloops: base.maxSloops,
		};
		let items = [...maximise.items];

		// Each round exhausts at least one binding constraint, so the cap only guards float slivers.
		const maxRounds = Math.max(4, items.length + 2);
		for (let round = 1; round <= maxRounds; round++) {
			const first = round === 1;
			// Fixed targets, demanded power/sink points and locked nodes are built exactly once, in the first round.
			const roundBase: SolverRequest = {
				...base,
				productions: first ? base.productions : [],
				// The percentage keeps applying to whatever later rounds generate.
				extraPower: first ? base.extraPower : base.extraPower.percentageOnly(),
				powerDemand: first ? base.powerDemand : 0,
				sinkPointsDemand: first ? base.sinkPointsDemand : 0,
				resourceLimits: left.limits,
				inputs: left.inputs,
				carryInputs: this.carrySources(left.carries, data),
				maxSloops: left.sloops,
				subplanBlocks: first ? base.subplanBlocks : [],
			};
			const roundLocked = first ? lockedNodes : [];

			const maxRequest: SolverRequest = {...roundBase, maximise: {category: maximise.category, items}};
			const maxSolution = await this.solveMaximum(this.writer.write(maxRequest, data, roundLocked), maxRequest, plan, run);
			const maxStatus = this.reader.status(maxSolution.Status);
			if (maxStatus === 'Unbounded') {
				throw this.unboundedError(roundBase);
			}
			if (maxStatus !== 'Optimal') {
				if (first) {
					return {status: maxStatus, nodes: [], achievedMaximums: achieved};
				}
				break;
			}
			// Fixing slightly below the found maximum keeps the re-optimisation solve feasible despite float noise.
			const rate = Math.floor((this.reader.columns(maxSolution).get('MaxRate') ?? 0) * 1e6) / 1e6;
			if (!first && rate < epsilon) {
				break;
			}

			const fixRequest: SolverRequest = {
				...roundBase,
				productions: [...roundBase.productions, ...items.map(item => ({item, amount: rate}))],
				powerDemand: roundBase.powerDemand + (maximise.category === 'power' ? rate : 0),
				sinkPointsDemand: roundBase.sinkPointsDemand + (maximise.category === 'sinkPoints' ? rate : 0),
			};
			const fixSolution = await this.awaitSolve(this.writer.write(fixRequest, data, roundLocked), this.requests.solveOptions(fixRequest, plan), run);
			const fixStatus = this.reader.status(fixSolution.Status);
			if (fixStatus !== 'Optimal') {
				return {status: fixStatus, nodes: [], achievedMaximums: achieved};
			}

			items.forEach(item => achieved[item.className] += rate);
			if (maximise.category !== 'items') {
				achieved[specialKey] += rate;
			}

			const columns = this.reader.columns(fixSolution);
			columns.forEach((primal, name) => merged.set(name, (merged.get(name) ?? 0) + primal));
			left = this.leftoversAfter(columns, left, roundBase.subplanBlocks);

			if (maximise.category === 'items') {
				items = await this.probeProducible(items, this.probeBase(base, left, data), data, run);
				if (items.length === 0) {
					break;
				}
			} else if (rate < epsilon) {
				break;
			}
		}

		this.netCarries(merged);
		return {
			status: 'Optimal',
			nodes: [
				...this.reader.nodes(merged, data, this.groupingModes.resolve(plan.settings)),
				...this.reader.augmenterNodes(plan, data),
			],
			achievedMaximums: achieved,
			subplanSizes: this.reader.subplanSizes(merged, base.subplanBlocks),
		};
	}

	/**
	 * Solved with a tight gap under a HiGHS time limit: a time-limited incumbent is still the best rate found so far,
	 * while hitting the limit without one falls back to the user's sloop accuracy.
	 */
	private async solveMaximum(lp: string, request: SolverRequest, plan: Plan, run: SolveRunHandle): Promise<HighsSolution>
	{
		const tight = this.requests.maximiseOptions(request, plan);
		const solution = await this.awaitSolve(lp, tight, run);
		if (solution.Status !== MaximiseRunner.TIME_LIMIT_STATUS) {
			return solution;
		}
		if (isFinite(solution.ObjectiveValue)) {
			return {...solution, Status: 'Optimal'};
		}
		return this.awaitSolve(lp, this.requests.solveOptions(request, plan), run);
	}

	private unboundedError(roundBase: SolverRequest): SolveSettingsError
	{
		// Input-free recipes (e.g. the FICSMAS Gift Tree) make their products limitless whatever the resource limits are.
		const free = roundBase.recipes.filter(recipe => recipe.ingredients.length === 0 && recipe.producedIn.length > 0);
		const unlimitedInputs = roundBase.inputs.filter(input => !isFinite(input.amount));
		if (free.length > 0) {
			return new SolveSettingsError(`There is no limit to how much can be made, because ${free.map(recipe => recipe.name).join(', ')} needs no inputs. Turn it off.`, ['recipes']);
		}
		if (unlimitedInputs.length > 0) {
			return new SolveSettingsError(`There is no limit to how much can be made, because ${unlimitedInputs.map(input => input.item.name).join(', ')} is an unlimited input. Give it an amount.`, ['input']);
		}
		return new SolveSettingsError('There is no limit to how much can be made. Set raw resource limits.', ['resources']);
	}

	private probeBase(base: SolverRequest, left: MaximiseLeftovers, data: Data): SolverRequest
	{
		return {
			...base,
			productions: [],
			extraPower: base.extraPower.percentageOnly(),
			powerDemand: 0,
			sinkPointsDemand: 0,
			resourceLimits: left.limits,
			inputs: left.inputs,
			carryInputs: this.carrySources(left.carries, data),
			maxSloops: 0,
			subplanBlocks: [],
		};
	}

	/** Somersloops never make an unproducible item producible, so the probes stay pure LPs. */
	private async probeProducible(items: Item[], probeBase: SolverRequest, data: Data, run: SolveRunHandle): Promise<Item[]>
	{
		const producible: Item[] = [];
		for (const item of items) {
			const request: SolverRequest = {...probeBase, maximise: {category: 'items', items: [item]}};
			const solution = await this.awaitSolve(this.writer.write(request, data, []), {}, run);
			if (this.reader.status(solution.Status) === 'Optimal'
				&& (this.reader.columns(solution).get('MaxRate') ?? 0) >= MaximiseRunner.EPSILON) {
				producible.push(item);
			}
		}
		return producible;
	}

	private leftoversAfter(columns: Map<string, number>, left: MaximiseLeftovers, blocks: SubplanBlock[]): MaximiseLeftovers
	{
		const nextLimits = {...left.limits};
		const nextInputs = left.inputs.map(input => ({...input}));
		const nextCarries = new Map(left.carries);
		let usedSloops = 0;

		blocks.filter(block => !block.fixed).forEach(block => {
			const size = columns.get(block.variable) ?? 0;
			if (size <= 0) {
				return;
			}
			usedSloops += block.sharedSloops * size;
			block.sharedMines.forEach((amount, className) => {
				if (nextLimits[className] !== undefined) {
					nextLimits[className] = Math.max(0, nextLimits[className] - amount * size);
				}
			});
		});

		columns.forEach((primal, name) => {
			if (primal <= 0) {
				return;
			}
			if (name.endsWith('_count')) {
				const sloopCount = parseInt(name.slice(name.lastIndexOf('#') + 1), 10);
				if (isFinite(sloopCount)) {
					usedSloops += sloopCount * primal;
				}
				return;
			}
			const separator = name.indexOf('@');
			if (separator < 0) {
				return;
			}
			const itemClass = name.slice(0, separator);
			const kind = name.slice(separator + 1);
			if (kind === 'Mine' && nextLimits[itemClass] !== undefined) {
				nextLimits[itemClass] = Math.max(0, nextLimits[itemClass] - primal);
			} else if (kind === 'Input') {
				const input = nextInputs.find(source => source.item.className === itemClass);
				if (input) {
					input.amount = Math.max(0, input.amount - primal);
				}
			} else if (kind === 'Carry') {
				nextCarries.set(itemClass, Math.max(0, (nextCarries.get(itemClass) ?? 0) - primal));
			} else if (kind === 'Byproduct') {
				nextCarries.set(itemClass, (nextCarries.get(itemClass) ?? 0) + primal);
			}
		});

		return {
			limits: nextLimits,
			inputs: nextInputs.filter(input => input.amount > MaximiseRunner.EPSILON),
			sloops: Math.max(0, left.sloops - Math.round(usedSloops)),
			carries: nextCarries,
		};
	}

	private carrySources(carries: Map<string, number>, data: Data): InputSource[]
	{
		const sources: InputSource[] = [];
		carries.forEach((amount, className) => {
			const item = data.searchItemByClassName(className);
			if (item && amount > MaximiseRunner.EPSILON) {
				sources.push({item, amount, weight: 0});
			}
		});
		return sources;
	}

	/** A byproduct one round makes and a later one consumes is bookkeeping, not a real leftover. */
	private netCarries(columns: Map<string, number>): void
	{
		[...columns.keys()].filter(name => name.endsWith('@Carry')).forEach(name => {
			const itemClass = name.slice(0, name.indexOf('@'));
			const carried = columns.get(name) ?? 0;
			const byproductKey = itemClass + '@Byproduct';
			columns.set(byproductKey, Math.max(0, (columns.get(byproductKey) ?? 0) - carried));
			columns.delete(name);
		});
	}

	private awaitSolve(lp: string, options: SolveOptions, run: SolveRunHandle): Promise<HighsSolution>
	{
		return new Promise<HighsSolution>((resolve, reject) => {
			if (run.cancelled) {
				reject(new Error('Calculation cancelled'));
				return;
			}
			const subscription = this.solver.solve(lp, options).subscribe({
				next: solution => {
					run.cancelCurrent = null;
					resolve(solution);
				},
				error: (err: unknown) => {
					run.cancelCurrent = null;
					reject(err instanceof Error ? err : new Error(String(err)));
				},
			});
			run.cancelCurrent = () => {
				subscription.unsubscribe();
				reject(new Error('Calculation cancelled'));
			};
		});
	}

}
