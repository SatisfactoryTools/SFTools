import {Injectable} from '@angular/core';
import {map, Observable, of} from 'rxjs';
import {VersionManager} from '@src/Model/Data/VersionManager';
import {ExtraPowerResolver} from '@src/Model/Planner/ExtraPowerResolver';
import {CalculationFailure} from '@src/Model/Planner/Failure/CalculationFailure';
import {GroupingModeResolver} from '@src/Model/Planner/GroupingModeResolver';
import {Plan} from '@src/Model/Planner/Plan';
import {ProductionLpWriter} from '@src/Model/Planner/Solver/Lp/ProductionLpWriter';
import {MaximiseRunner} from '@src/Model/Planner/Solver/MaximiseRunner';
import {ProductionSolutionReader} from '@src/Model/Planner/Solver/ProductionSolutionReader';
import {Node} from '@src/Model/Planner/Solver/Response/Node';
import {SolverResponse} from '@src/Model/Planner/Solver/Response/SolverResponse';
import {SubplanNode} from '@src/Model/Planner/Solver/Response/SubplanNode';
import {SolveFailureDiagnoser} from '@src/Model/Planner/Solver/SolveFailureDiagnoser';
import {SolverRequestBuilder} from '@src/Model/Planner/Solver/SolverRequestBuilder';
import {SolverService} from '@src/Model/Planner/Solver/SolverService';
import {SolveSettingsError} from '@src/Model/Planner/Solver/SolveSettingsError';
import {SolverWorkerResponseType} from '@src/Model/Planner/Solver/Worker/SolverWorkerResponseType';

@Injectable({providedIn: 'root'})
export class ProductionSolverService
{

	public constructor(
		private readonly solver: SolverService,
		private readonly versionManager: VersionManager,
		private readonly requests: SolverRequestBuilder,
		private readonly writer: ProductionLpWriter,
		private readonly reader: ProductionSolutionReader,
		private readonly maximiser: MaximiseRunner,
		private readonly diagnoser: SolveFailureDiagnoser,
		private readonly groupingModes: GroupingModeResolver,
		private readonly extraPower: ExtraPowerResolver,
	)
	{
	}

	public solve(plan: Plan, lockedNodes: Node[] = []): Observable<SolverResponse>
	{
		const data = this.versionManager.activeVersionData();
		if (data === null) {
			throw new Error('No active version data');
		}
		// Locked nodes alone make a solve meaningful: the LP builds what their inputs demand.
		if (plan.requests.length === 0 && lockedNodes.length === 0) {
			return of({status: 'Empty' as SolverWorkerResponseType, nodes: []});
		}

		// The augmenters are built before any machine gets a somersloop, so an
		// over-spent budget is a settings mistake rather than a hard solve.
		const extra = this.extraPower.resolve(plan.settings);
		const sloopBudget = this.requests.sloopBudgetOf(plan);
		if (extra.sloopCost > sloopBudget) {
			throw new SolveSettingsError(`The ${extra.augmenters.count} alien power augmenters cost ${extra.sloopCost} somersloops, `
				+ `but the plan only has ${sloopBudget}. `
				+ 'Raise the budget or build fewer augmenters.', ['sloops', 'power']);
		}

		const optimisation = this.requests.optimisationTarget(plan, data);
		const blocks = this.requests.subplanBlocks(lockedNodes);
		// Subplan nodes go in as blocks, everything else locked stays a fixed column.
		const otherLocked = lockedNodes.filter(node => !(node instanceof SubplanNode));
		const request = this.requests.build(plan, data, optimisation, blocks);
		// Weighted inputs count as a goal of their own, as long as at least one is priced.
		const weightedInputs = optimisation.inputs && request.inputs.some(input => input.weight > 0);
		if (Object.keys(optimisation.rawResources).length === 0 && optimisation.power <= 0
			&& !ProductionLpWriter.hasMachineGoal(optimisation) && !weightedInputs) {
			throw new SolveSettingsError('No goal is turned on in the optimisation settings. Turn on at least one.', ['optimisation']);
		}
		const maximise = this.requests.maximiseTarget(plan, data);
		if (maximise !== null) {
			return this.maximiser.run(plan, data, request, maximise, otherLocked);
		}

		const lp = this.writer.write(request, data, otherLocked);
		return this.solver.solve(lp, this.requests.solveOptions(request, plan)).pipe(
			map(solution => {
				const response = this.reader.read(solution, data, this.groupingModes.resolve(plan.settings));
				return {
					...response,
					nodes: [...response.nodes, ...this.reader.augmenterNodes(plan, data)],
					subplanSizes: this.reader.subplanSizes(this.reader.columns(solution), blocks),
				};
			}),
		);
	}

	public diagnoseFailure(plan: Plan, lockedNodes: Node[] = []): Observable<CalculationFailure>
	{
		return this.diagnoser.diagnose(plan, lockedNodes, this);
	}

	public precheck(plan: Plan, lockedNodes: Node[] = []): CalculationFailure | null
	{
		return this.diagnoser.precheck(plan, lockedNodes);
	}

}
