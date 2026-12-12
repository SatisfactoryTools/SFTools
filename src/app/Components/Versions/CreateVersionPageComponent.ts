import {Component, ChangeDetectionStrategy} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {ActivatedRoute, Router, RouterLink} from '@angular/router';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {faCubes, faGlobe, faPuzzlePiece, faSliders, faTag} from '@fortawesome/free-solid-svg-icons';
import {InfoNoteComponent} from '@src/Components/Common/InfoNoteComponent';
import {ItemPickerComponent} from '@src/Components/Common/ItemPickerComponent';
import {ItemPickerOption} from '@src/Components/Common/ItemPickerOption';
import {ModSelection} from '@src/Components/Versions/ModSelection';
import {PickedMod} from '@src/Components/Versions/PickedMod';
import {VersionWorldEditor} from '@src/Components/Versions/VersionWorldEditor';
import {VersionWorldEditorComponent} from '@src/Components/Versions/VersionWorldEditorComponent';
import {ModsApiService} from '@src/Model/API/ModsApiService';
import {Mod} from '@src/Model/API/Schema/Mods/Mod';
import {ModVersion} from '@src/Model/API/Schema/Mods/ModVersion';
import {Version} from '@src/Model/API/Schema/Version';
import {VersionsApiService} from '@src/Model/API/VersionsApiService';
import {AuthService} from '@src/Model/Auth/AuthService';
import {VersionManager} from '@src/Model/Data/VersionManager';
import {WorldSettingsLabels} from '@src/Model/Data/WorldSettingsLabels';
import {WorldDataMode} from '@src/Model/API/Schema/World/WorldDataMode';
import {WorldDataPurity} from '@src/Model/API/Schema/World/WorldDataPurity';
import {PendingGameImport} from '@src/Model/Game/PendingGameImport';
import {PageFrameComponent} from '@src/Components/Common/PageFrameComponent';
import {HelpButtonComponent} from '@src/Components/Help/HelpButtonComponent';
import {ApiErrorMessage} from '@src/Model/ApiErrorMessage';
import {Plural} from '@src/Model/Plural';

@Component({
	templateUrl: './CreateVersionPageComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [FaIconComponent, FormsModule, RouterLink, ItemPickerComponent, InfoNoteComponent, PageFrameComponent, HelpButtonComponent, VersionWorldEditorComponent],
	providers: [VersionWorldEditor],
	styles: `
		.step-icon {
			width: 1.6rem;
			height: 1.6rem;
			display: inline-flex;
			align-items: center;
			justify-content: center;
			color: var(--sf-orange-text);
			font-size: 0.8rem;
			flex-shrink: 0;
		}
		.cost-group .btn {
			min-width: 3.4rem;
		}
		.summary-card {
			position: sticky;
			top: calc(var(--navbar-height, 56px) + 20px);
		}
		.summary-list {
			display: flex;
			flex-direction: column;
			gap: 0.35rem;
			margin: 0;
			padding: 0;
			list-style: none;
			font-size: 0.9rem;
		}
		.summary-list li {
			display: flex;
			justify-content: space-between;
			gap: 0.75rem;
		}
		.summary-list .value {
			text-align: right;
			font-weight: 600;
		}
		.summary-name {
			padding: 0.5rem 0.75rem;
			background: rgba(255, 255, 255, 0.05);
			border-left: 3px solid var(--bs-primary);
			word-break: break-word;
		}
	`,
})
export class CreateVersionPageComponent
{

	public readonly faCubes = faCubes;
	public readonly faSliders = faSliders;
	public readonly faPuzzlePiece = faPuzzlePiece;
	public readonly faGlobe = faGlobe;
	public readonly faTag = faTag;

	public readonly recipeCostOptions = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
	public readonly powerCostOptions = [0.25, 0.5, 0.75, 1, 2, 5];

	public baseId: string;
	public recipeCost = 1;
	public powerCost = 1;
	public name = '';
	public saving = false;
	public error: string | null = null;

	public mods: Mod[] = [];

	/** The session name of a save read for this world (empty when unnamed): the new version's map loads it. Null when no save waits for it. */
	public readonly carriedGame: string | null;

	public modsFailed = false;
	public selection = new ModSelection([]);

	public constructor(
		private readonly api: VersionsApiService,
		private readonly modsApi: ModsApiService,
		protected readonly auth: AuthService,
		protected readonly versionManager: VersionManager,
		public readonly world: VersionWorldEditor,
		private readonly router: Router,
		pendingGames: PendingGameImport,
		route: ActivatedRoute,
	)
	{
		this.baseId = this.baseVersions[0]?.id ?? '';
		// Filled in from elsewhere, e.g. a save file whose world this version lacks.
		const params = route.snapshot.queryParamMap;
		const modIds = params.get('mods')?.split(',') ?? [];
		this.prefill(params.get('base'), params.get('recipeCost'), params.get('powerCost'), params.get('seed'), params.get('mode'), params.get('purity'));
		const pending = pendingGames.pending()?.save ?? null;
		const linkedWorld = {seed: Number(params.get('seed') ?? 0), mode: params.get('mode') as WorldDataMode | null, purity: params.get('purity') as WorldDataPurity | null};
		this.carriedGame = pending?.world != null && WorldSettingsLabels.same(pending.world, linkedWorld) ? pending.sessionName ?? '' : null;
		this.modsApi.listMods().subscribe({
			next: mods => {
				this.mods = mods.filter(mod => mod.versions.length > 0);
				this.selection = new ModSelection(this.mods);
				// Each id is a mod version, or a whole mod (as the supported mods page links it), which picks its latest version.
				for (const id of modIds) {
					const wholeMod = this.mods.find(candidate => candidate.id === id);
					if (wholeMod !== undefined) {
						this.selection.add(wholeMod, this.latestVersionOf(wholeMod).id);
						continue;
					}
					const mod = this.mods.find(candidate => candidate.versions.some(version => version.id === id));
					if (mod !== undefined) {
						this.selection.add(mod, id);
					}
				}
			},
			// The mod list is optional; the rest of the page still works, so the failure stays quiet.
			error: () => this.modsFailed = true,
		});
	}

	private prefill(base: string | null, recipeCost: string | null, powerCost: string | null, seed: string | null, mode: string | null, purity: string | null): void
	{
		if (base !== null && this.baseVersions.some(version => version.id === base)) {
			this.baseId = base;
		}
		if (recipeCost !== null && this.recipeCostOptions.includes(Number(recipeCost))) {
			this.recipeCost = Number(recipeCost);
		}
		if (powerCost !== null && this.powerCostOptions.includes(Number(powerCost))) {
			this.powerCost = Number(powerCost);
		}
		if (this.world.prefill(seed, mode, purity)) {
			void this.world.load(this.baseVersion);
		}
	}

	/** Only public versions qualify as a base - customs cannot derive from customs. */
	public get baseVersions(): Version[]
	{
		return this.versionManager.versions().filter(version => !version.custom);
	}

	public get availableModOptions(): ItemPickerOption[]
	{
		const pickedIds = new Set(this.picked.map(entry => entry.mod.id));
		return this.mods
			.filter(mod => !pickedIds.has(mod.id))
			.map(mod => ({value: mod.id, label: mod.public ? mod.name : `${mod.name} (custom)`, iconHash: null}))
			.sort((a, b) => a.label.localeCompare(b.label));
	}

	public get picked(): PickedMod[]
	{
		return this.selection.picked;
	}

	public addMod(modId: string): void
	{
		const mod = this.mods.find(candidate => candidate.id === modId);
		if (mod) {
			this.selection.add(mod, this.latestVersionOf(mod).id);
		}
	}

	public changeModVersion(entry: PickedMod, versionId: string): void
	{
		this.selection.changeVersion(entry, versionId);
	}

	public removeMod(entry: PickedMod): void
	{
		this.selection.remove(entry);
	}

	public neededByLabel(entry: PickedMod): string
	{
		return this.selection.neededBy(entry).map(mod => mod.name).join(', ');
	}

	private latestVersionOf(mod: Mod): ModVersion
	{
		// >= so same-second creations resolve to the later list entry (the API appends new versions).
		return mod.versions.reduce((latest, candidate) => candidate.createdAt >= latest.createdAt ? candidate : latest);
	}

	public onBaseChanged(): void
	{
		this.world.reset();
	}

	public get canCreate(): boolean
	{
		return !this.saving && !this.world.loading && this.baseId !== ''
			&& (this.recipeCost !== 1 || this.powerCost !== 1 || this.picked.length > 0 || this.world.rows.length > 0 || this.world.settingsChanged);
	}

	public get baseVersion(): Version | null
	{
		return this.baseVersions.find(version => version.id === this.baseId) ?? null;
	}

	public get changes(): string[]
	{
		const parts: string[] = [];
		if (this.recipeCost !== 1) {
			parts.push(`recipe ×${this.recipeCost}`);
		}
		if (this.powerCost !== 1) {
			parts.push(`power ×${this.powerCost}`);
		}
		if (this.picked.length > 0) {
			parts.push(Plural.count(this.picked.length, 'mod'));
		}
		if (this.world.rows.length > 0) {
			parts.push('modified resources');
		}
		return parts;
	}

	/** Mirrors the server's default name so the empty name field shows what it will become. */
	public get namePlaceholder(): string
	{
		const base = this.baseVersion;
		if (!base) {
			return '';
		}
		const parts = this.changes;
		return parts.length > 0 ? `${base.name} (${parts.join(', ')})` : base.name;
	}

	public async create(): Promise<void>
	{
		if (!this.canCreate) {
			return;
		}
		// Picked world settings that were never loaded would otherwise be dropped silently.
		if (this.world.rows.length === 0 && this.world.settingsChanged) {
			await this.world.load(this.baseVersion);
			if (this.world.rows.length === 0) {
				return;
			}
		}
		this.saving = true;
		this.error = null;

		const name = this.name.trim();
		const mods = this.picked.map(entry => entry.versionId);
		this.api.createVersion({
			base: this.baseId,
			recipeCost: this.recipeCost,
			powerCost: this.powerCost,
			...(name !== '' ? {name} : {}),
			...(mods.length > 0 ? {mods} : {}),
			...(this.world.rows.length > 0 ? {worldData: this.world.payload()} : {}),
		}).subscribe({
			next: version => {
				this.versionManager.registerCreatedVersion(version);
				// The map loads the save that waits for this world.
				void this.router.navigate(this.carriedGame !== null ? ['/', this.versionManager.urlSlug(version), 'map'] : ['/', this.versionManager.urlSlug(version)]);
			},
			error: (err: unknown) => {
				this.saving = false;
				this.error = ApiErrorMessage.of(err, 'Could not create the custom version.');
			},
		});
	}

}
