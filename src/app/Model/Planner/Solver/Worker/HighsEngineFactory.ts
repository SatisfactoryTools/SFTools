import type {HighsEngine} from './HighsEngine';

export type HighsEngineFactory = (options: {locateFile: (file: string) => string}) => Promise<HighsEngine>;
