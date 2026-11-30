import type {HighsEngine} from './HighsEngine';
import type {HighsEngineFactory} from './HighsEngineFactory';
import type {RawPrecisionSolution} from './RawPrecisionSolution';

export class HighsLoader
{

	private engine: HighsEngine | null = null;
	private enginePromise: Promise<HighsEngine> | null = null;

	public get loaded(): boolean
	{
		return this.engine !== null;
	}

	/** A failed download is forgotten so the next calculation retries it. */
	public get(): Promise<HighsEngine>
	{
		if (this.enginePromise === null) {
			this.enginePromise = this.load().then(
				engine => this.engine = engine,
				(e: unknown) => {
					this.enginePromise = null;
					throw new Error(`The calculation engine could not be downloaded: ${e instanceof Error ? e.message : String(e)}`);
				},
			);
		}
		return this.enginePromise;
	}

	public static restoreFullPrecisionPrimals(solution: RawPrecisionSolution): void
	{
		const raw = solution.raw;
		delete solution.raw;
		if (!raw || !solution.Columns) {
			return;
		}

		const lines = raw.split(/\r?\n/);
		const primalStart = lines.findIndex(line => line.startsWith('# Primal solution values'));
		if (primalStart === -1) {
			return;
		}
		const header = lines.findIndex((line, index) => index > primalStart && line.startsWith('# Columns'));
		if (header === -1) {
			return;
		}

		const count = parseInt(lines[header].slice('# Columns'.length), 10);
		for (let i = header + 1; i <= header + count && i < lines.length; i++) {
			const parts = lines[i].split(/\s+/);
			if (parts.length !== 2) {
				continue;
			}
			const column = solution.Columns[parts[0]];
			const value = parseFloat(parts[1]);
			if (column && isFinite(value)) {
				column.Primal = value;
			}
		}
	}

	// highs.js is CJS and cannot be imported directly: fetched as text, given an ESM export and import()ed via a Blob URL,
	// which bypasses Vite's @fs/ resolution in dev and avoids importScripts(), which module workers lack.
	private async load(): Promise<HighsEngine>
	{
		const base = `${self.location.origin}/assets`;
		const response = await fetch(`${base}/highs.js`);
		if (!response.ok) {
			throw new Error(`HTTP ${response.status}`);
		}
		const text = await response.text();
		const blob = new Blob([HighsLoader.patchSolutionPrecision(text), '\nexport default Module;'], {type: 'application/javascript'});
		const blobUrl = URL.createObjectURL(blob);
		try {
			const mod = await import(blobUrl) as {default: HighsEngineFactory};
			return mod.default({locateFile: (file: string) => `${base}/${file}`});
		} finally {
			URL.revokeObjectURL(blobUrl);
		}
	}

	/**
	 * highs.js parses HiGHS's pretty text output, which carries only 6 significant digits - on large flows that
	 * unbalances items and raises phantom supply warnings. The patch also writes the raw full-precision solution.
	 */
	private static patchSolutionPrecision(source: string): string
	{
		const anchorRead = 'const solution=FS.readFile(SOLUTION_FILENAME,{encoding:"utf8"});';
		const anchorParse = 'const output=parseResult(solution.split(/\\r?\\n/),status);';
		if (!source.includes(anchorRead) || !source.includes(anchorParse)) {
			console.warn('highs.js precision patch anchors not found - solver primals stay at 6 significant digits');
			return source;
		}
		return source
			.replace(anchorRead,
				'Module["cwrap"]("Highs_writeSolution","number",["number","string"])(highs,"raw_"+SOLUTION_FILENAME);'
				+ 'const rawSolution=FS.readFile("raw_"+SOLUTION_FILENAME,{encoding:"utf8"});'
				+ 'FS.unlink("raw_"+SOLUTION_FILENAME);'
				+ anchorRead)
			.replace(anchorParse, anchorParse + 'output.raw=rawSolution;');
	}

}
