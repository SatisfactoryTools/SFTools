/// <reference lib="webworker" />
import type {SolverWorkerCommand} from './SolverWorkerCommand';
import {SolverWorkerRunner} from './SolverWorkerRunner';

const runner = new SolverWorkerRunner(message => postMessage(message));

addEventListener('message', ({data}: MessageEvent<SolverWorkerCommand>) => runner.handle(data));
