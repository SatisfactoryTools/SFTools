import {HighsLoader} from './HighsLoader';
import type {RawPrecisionSolution} from './RawPrecisionSolution';
import type {SolverWorkerCommand} from './SolverWorkerCommand';
import type {SolverWorkerMessage} from './SolverWorkerMessage';

export class SolverWorkerRunner
{

	private readonly highs = new HighsLoader();
	private readonly cancelledIds = new Set<string>();

	public constructor(private readonly send: (message: SolverWorkerMessage) => void)
	{
		// Started as soon as the worker exists, so highs.wasm is usually downloaded before the first calculation.
		this.highs.get().catch(() => undefined);
	}

	public async handle(command: SolverWorkerCommand): Promise<void>
	{
		if (command.type === 'cancel') {
			this.cancelledIds.add(command.id);
			return;
		}
		const {id, problem, options} = command;
		try {
			if (!this.highs.loaded) {
				this.send({type: 'progress', id, stage: 'loading'});
			}
			const engine = await this.highs.get();
			if (this.cancelledIds.delete(id)) {
				return;
			}
			this.send({type: 'progress', id, stage: 'solving'});
			const solution = engine.solve(problem, {
				presolve: 'on',
				mip_heuristic_effort: 0.3,
				mip_detect_symmetry: true,
				mip_rel_gap: options?.mipRelGap ?? 0.05,
				small_matrix_value: 1e-7,
				primal_feasibility_tolerance: 1e-9,
				dual_feasibility_tolerance: 1e-9,
				// Unlike the service-side timeout, HiGHS' own limit stops with the best solution found so far.
				...(options?.timeLimitSeconds !== undefined ? {time_limit: options.timeLimitSeconds} : {}),
			});
			HighsLoader.restoreFullPrecisionPrimals(solution as RawPrecisionSolution);
			this.send({type: 'result', id, solution, error: null});
		} catch (e) {
			if (!this.cancelledIds.delete(id)) {
				this.send({type: 'result', id, solution: null, error: e instanceof Error ? e.message : String(e)});
			}
		}
	}

}
