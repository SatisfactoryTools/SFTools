import {Injectable} from '@angular/core';
import {firstValueFrom, forkJoin, of} from 'rxjs';
import {ConfirmDialogService} from '@src/Components/Common/ConfirmDialogService';
import {LoadedWorldSettings} from '@src/Components/Versions/LoadedWorldSettings';
import {WorldResourceRow} from '@src/Components/Versions/WorldResourceRow';
import {ItemForm} from '@src/Model/API/Schema/Data/Parts/ItemForm';
import {Version} from '@src/Model/API/Schema/Version';
import {FrackingCoreCounts} from '@src/Model/API/Schema/World/FrackingCoreCounts';
import {PurityCounts} from '@src/Model/API/Schema/World/PurityCounts';
import {WorldDataMode} from '@src/Model/API/Schema/World/WorldDataMode';
import {WorldDataPayload} from '@src/Model/API/Schema/World/WorldDataPayload';
import {WorldDataPurity} from '@src/Model/API/Schema/World/WorldDataPurity';
import {VersionsApiService} from '@src/Model/API/VersionsApiService';
import {ApiErrorMessage} from '@src/Model/ApiErrorMessage';
import {Data} from '@src/Model/Data/Data';
import {DataTransformer} from '@src/Model/Data/DataTransformer';
import {WorldLimitsCalculator} from '@src/Model/Data/WorldLimitsCalculator';
import {WorldSettingsLabels} from '@src/Model/Data/WorldSettingsLabels';

/** The world resource nodes step of the version editor: shared by the page (summary, create) and its card. */
@Injectable()
export class VersionWorldEditor
{

	public static readonly SEED_MIN = -2147483648;
	public static readonly SEED_MAX = 2147483647;
	private static readonly EMPTY_COUNTS: PurityCounts = {impure: 0, normal: 0, pure: 0};

	public readonly modeOptions = WorldSettingsLabels.MODES;
	public readonly purityOptions = WorldSettingsLabels.PURITIES;

	// Changing these does NOT clear the table: it keeps the counts of the settings it was loaded from (loadedSettings), which are what get echoed on create.
	public seed = 0;
	public mode: WorldDataMode = 'none';
	public purity: WorldDataPurity = 'no-change';
	public loading = false;
	public error: string | null = null;

	public customise = false;

	public rows: WorldResourceRow[] = [];
	public geysers: PurityCounts | null = null;
	private gameVersion = '';
	private loadedSettings: LoadedWorldSettings | null = null;
	private dirty = false;

	private baseData: Data | null = null;
	private baseDataPath: string | null = null;

	public constructor(
		private readonly confirmDialog: ConfirmDialogService,
		private readonly api: VersionsApiService,
		private readonly transformer: DataTransformer,
		private readonly limitsCalculator: WorldLimitsCalculator,
	)
	{
	}

	/** True when all three are known settings, so the counts can be loaded right away. */
	public prefill(seed: string | null, mode: string | null, purity: string | null): boolean
	{
		const worldMode = this.modeOptions.find(option => option.value === mode)?.value;
		const worldPurity = this.purityOptions.find(option => option.value === purity)?.value;
		if (seed === null || worldMode === undefined || worldPurity === undefined) {
			return false;
		}
		this.seed = Number(seed);
		this.mode = worldMode;
		this.purity = worldPurity;
		return true;
	}

	public get seedValid(): boolean
	{
		return Number.isInteger(this.seed) && this.seed >= VersionWorldEditor.SEED_MIN && this.seed <= VersionWorldEditor.SEED_MAX;
	}

	public get settingsChanged(): boolean
	{
		return this.mode !== 'none' || this.purity !== 'no-change';
	}

	public reset(): void
	{
		this.baseData = null;
		this.baseDataPath = null;
		this.rows = [];
		this.geysers = null;
		this.loadedSettings = null;
		this.dirty = false;
		this.error = null;
	}

	public async load(base: Version | null): Promise<void>
	{
		if (this.loading || !this.seedValid) {
			return;
		}
		if (this.dirty && !await this.confirmDialog.ask({message: 'Load the node counts again? Your edits will be replaced.', confirmLabel: 'Load again'})) {
			return;
		}
		if (!base) {
			return;
		}
		this.loading = true;
		this.error = null;

		const settings: LoadedWorldSettings = {seed: this.seed, mode: this.mode, purity: this.purity};
		const baseData = this.baseData !== null && this.baseDataPath === base.dataPath
			? of(this.baseData)
			: this.api.loadVersionFile(base);

		try {
			const {preview, file} = await firstValueFrom(forkJoin({
				preview: this.api.worldDataPreview(settings),
				file: baseData,
			}));
			this.baseData = file instanceof Data ? file : this.transformer.transform(file);
			this.baseDataPath = base.dataPath;
			this.gameVersion = preview.gameVersion;
			this.geysers = preview.geysers;
			this.loadedSettings = settings;
			this.dirty = false;

			const classNames = new Set([...Object.keys(preview.resourceNodes), ...Object.keys(preview.frackingCores)]);
			this.rows = [...classNames]
				.map(className => {
					const item = this.baseData?.searchItemByClassName(className);
					const nodes = preview.resourceNodes[className] ?? null;
					const well = preview.frackingCores[className] ?? null;
					const row: WorldResourceRow = {
						className,
						name: item?.name ?? className,
						iconHash: item?.icon ?? null,
						solid: (item?.form ?? ItemForm.Solid) === ItemForm.Solid,
						hasNodes: nodes !== null,
						nodes: {...(nodes ?? VersionWorldEditor.EMPTY_COUNTS)},
						hasWells: well !== null,
						cores: well?.cores ?? 0,
						satellites: {...(well?.satellites ?? VersionWorldEditor.EMPTY_COUNTS)},
						limit: 0,
					};
					row.limit = this.computedLimit(row);
					return row;
				})
				.sort((a, b) => a.name.localeCompare(b.name));
			this.loading = false;
		} catch (caught) {
			this.loading = false;
			this.error = ApiErrorMessage.of(caught, 'Could not load the node counts.');
		}
	}

	public onCountChange(row: WorldResourceRow): void
	{
		row.limit = this.computedLimit(row);
		this.dirty = true;
	}

	public onLimitChange(): void
	{
		this.dirty = true;
	}

	public limitMatches(row: WorldResourceRow): boolean
	{
		return row.limit === this.computedLimit(row);
	}

	public countsText(counts: PurityCounts): string
	{
		return `${counts.impure} / ${counts.normal} / ${counts.pure}`;
	}

	public get geyserSummary(): string | null
	{
		return this.geysers !== null ? this.countsText(this.geysers) : null;
	}

	public get summary(): string
	{
		if (this.rows.length === 0) {
			return 'Unchanged';
		}
		const settings = this.loadedSettings;
		if (settings === null || (settings.mode === 'none' && settings.purity === 'no-change')) {
			return this.dirty ? 'Edited by hand' : 'Vanilla counts';
		}
		const mode = this.modeOptions.find(option => option.value === settings.mode)?.label ?? settings.mode;
		return `${mode}, seed ${settings.seed}`;
	}

	public payload(): WorldDataPayload
	{
		const settings = this.loadedSettings ?? {seed: this.seed, mode: this.mode, purity: this.purity};
		const resourceNodes: Record<string, PurityCounts> = {};
		const frackingCores: Record<string, FrackingCoreCounts> = {};
		const limits: Record<string, number> = {};
		this.rows.forEach(row => {
			if (row.hasNodes) {
				resourceNodes[row.className] = {...row.nodes};
			}
			if (row.hasWells) {
				frackingCores[row.className] = {cores: row.cores, satellites: {...row.satellites}};
			}
			limits[row.className] = row.limit;
		});
		return {
			...settings,
			nodes: {
				gameVersion: this.gameVersion,
				...settings,
				resourceNodes,
				geysers: this.geysers ?? {...VersionWorldEditor.EMPTY_COUNTS},
				frackingCores,
			},
			limits,
		};
	}

	private computedLimit(row: WorldResourceRow): number
	{
		return this.limitsCalculator.rowLimit(
			row.hasNodes ? row.nodes : null,
			row.hasWells ? row.satellites : null,
			row.solid,
		);
	}

}
