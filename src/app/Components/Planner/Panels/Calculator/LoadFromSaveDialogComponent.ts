import {Component, ChangeDetectionStrategy, computed, ElementRef, EventEmitter, Input, OnDestroy, OnInit, Output, Signal, signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {NgTemplateOutlet} from '@angular/common';
import {Subscription} from 'rxjs';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {faCheck, faCircleCheck, faCopy, faTriangleExclamation} from '@fortawesome/free-solid-svg-icons';
import {ClipboardService} from '@src/Model/ClipboardService';
import {ModalComponent} from '@src/Components/Common/ModalComponent';
import {InfoNoteComponent} from '@src/Components/Common/InfoNoteComponent';
import {Version} from '@src/Model/API/Schema/Version';
import {VersionManager} from '@src/Model/Data/VersionManager';
import {WorldSettingsLabels} from '@src/Model/Data/WorldSettingsLabels';
import {Game} from '@src/Model/Game/Game';
import {GameEditor} from '@src/Model/Game/GameEditor';
import {GameLabels} from '@src/Model/Game/GameLabels';
import {GameManager} from '@src/Model/Game/GameManager';
import {GameSaveImport} from '@src/Model/Game/GameSaveImport';
import {GameWorldTransfer} from '@src/Model/Game/GameWorldTransfer';
import {WorldNodesManager} from '@src/Model/Map/WorldNodesManager';
import {PlanSettings} from '@src/Model/Planner/PlanSettings';
import {SaveFileHeader} from '@src/Model/SaveFile/SaveFileHeader';
import {SaveFileService} from '@src/Model/SaveFile/SaveFileService';
import {SaveFolderHint} from '@src/Model/SaveFile/SaveFolderHint';
import {SaveFolderHints} from '@src/Model/SaveFile/SaveFolderHints';
import {SaveGameRelease} from '@src/Model/SaveFile/SaveGameRelease';
import {SaveSettingsMapper} from '@src/Model/SaveFile/SaveSettingsMapper';
import {SaveSettingsMapResult} from '@src/Model/SaveFile/SaveSettingsMapResult';
import {SaveWorldMapper} from '@src/Model/SaveFile/SaveWorldMapper';
import {SaveWorldMapResult} from '@src/Model/SaveFile/SaveWorldMapResult';
import {LoadFromSaveState} from '@src/Components/Planner/Panels/Calculator/LoadFromSaveState';
import {ProgressDialogTab} from '@src/Components/Planner/Panels/Calculator/ProgressDialogTab';
import {CalculatorTabStateService} from '@src/Components/Planner/Panels/Calculator/CalculatorTabStateService';
import {TierUnlockResolver} from '@src/Model/SaveFile/TierUnlockResolver';
import {EnabledRecipesResolver} from '@src/Model/Planner/EnabledRecipesResolver';
import {PlanManager} from '@src/Model/Planner/PlanManager';

@Component({
	selector: 'load-from-save-dialog',
	templateUrl: './LoadFromSaveDialogComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [FaIconComponent, FormsModule, NgTemplateOutlet, InfoNoteComponent, ModalComponent],
	styles: `
		.save-dialog {
			width: min(560px, calc(100vw - 2rem));
			max-height: calc(100dvh - 2rem);
		}
		.tier-option {
			min-width: 4.5rem;
		}
		.save-dialog .card-body {
			overflow-y: auto;
		}
		.file-row {
			display: flex;
			flex-wrap: wrap;
			align-items: center;
			gap: 0.25rem 0.75rem;
		}
		.file-name {
			overflow-wrap: anywhere;
		}
		.folder-path {
			display: block;
			overflow-wrap: anywhere;
		}
		.folder-other summary {
			cursor: pointer;
		}
		.parse-progress {
			height: 0.5rem;
		}
	`,
})
export class LoadFromSaveDialogComponent implements OnInit, OnDestroy
{

	/** The plan or folder the unlocks go to; null when there is none, and only the map's parts can be loaded. */
	@Input() public targetName: string | null = null;
	/** Opened from the map: only the map's parts start ticked. */
	@Input() public mapOnly = false;
	/** Why the unlocks cannot be saved to the target; null when they can. */
	@Input() public planBlocker: string | null = null;
	/** The map has no plan to set progress for, so it only offers the save file. */
	@Input() public set initialTab(tab: ProgressDialogTab)
	{
		this.tabSignal.set(tab);
	}
	/** Only the parts that were ticked: the target's settings may have changed while the dialog was open. */
	@Output() public readonly apply = new EventEmitter<Partial<PlanSettings> | null>();
	@Output() public readonly close = new EventEmitter<void>();

	public readonly faTriangleExclamation = faTriangleExclamation;

	public loadMachines = true;
	public loadRecipes = true;
	public loadGenerators = true;
	public loadTakenNodes = true;
	public loadCollected = true;
	public loadPlayers = true;
	/** For a save of another playthrough than the game the map has: replace that game, or keep both. */
	public gameChoice: 'replace' | 'new' = 'replace';

	/** A version without a map has nowhere to show taken nodes or players. */
	public readonly hasMap = computed(() => this.worldNodes.path() !== null);

	private readonly tabSignal = signal<ProgressDialogTab>('save');
	public readonly tab: Signal<ProgressDialogTab> = this.tabSignal.asReadonly();

	private readonly tierSignal = signal<number | null>(null);
	public readonly tier: Signal<number | null> = this.tierSignal.asReadonly();

	public readonly tiers = computed(() => {
		const data = this.versionManager.activeVersionData();
		return data ? this.tierUnlocks.tiers(data) : [];
	});

	/** Alternates come from hard drives, not tiers: the plan keeps the ones it has. */
	public readonly tierResult = computed<SaveSettingsMapResult | null>(() => {
		const tier = this.tierSignal();
		const data = this.versionManager.activeVersionData();
		if (tier === null || !data) {
			return null;
		}
		const settings = this.planManager.activeSettings() ?? {calculationMode: 'automatic' as const};
		const current = this.enabledRecipes.resolve(settings, data);
		const recipes = this.tierUnlocks.unlockedRecipes(tier, data);
		data.getRecipesForMachines()
			.filter(recipe => recipe.alternate)
			.forEach(recipe => current.has(recipe.className) ? recipes.add(recipe.className) : recipes.delete(recipe.className));
		return this.mapper.mapUnlocked(recipes, data);
	});

	private readonly stateSignal = signal<LoadFromSaveState>('idle');
	public readonly state: Signal<LoadFromSaveState> = this.stateSignal.asReadonly();

	private readonly errorSignal = signal<string | null>(null);
	public readonly error: Signal<string | null> = this.errorSignal.asReadonly();

	private readonly resultSignal = signal<SaveSettingsMapResult | null>(null);
	public readonly result: Signal<SaveSettingsMapResult | null> = this.resultSignal.asReadonly();

	private readonly worldSignal = signal<SaveWorldMapResult | null>(null);
	public readonly world: Signal<SaveWorldMapResult | null> = this.worldSignal.asReadonly();

	public readonly saveWorldLabel = computed(() => {
		const world = this.worldSignal()?.world;
		return world === undefined ? '' : WorldSettingsLabels.describe(world);
	});

	public readonly versionWorldLabel = computed(() => {
		const nodes = this.worldNodes.nodes();
		return nodes === null ? '' : WorldSettingsLabels.describe({seed: nodes.seed ?? 0, mode: nodes.mode ?? 'none', purity: nodes.puritySettings ?? 'no-change'});
	});

	/** Where the save's world can be had: an existing version first, else the create page filled in. */
	public readonly matchingVersion = computed<Version | null>(() => {
		const world = this.worldSignal();
		return world?.sameWorld === false ? this.transfer.matchingVersion(world.world) : null;
	});

	public readonly canCreateVersion = computed(() => {
		const world = this.worldSignal();
		return world?.sameWorld === false && this.transfer.canCreate(world.world);
	});

	/** The game this save continues: loading it keeps the marks made on the map by hand. */
	public readonly continuedGame = computed<Game | null>(() => this.games.gameOfSave(this.worldSignal()?.saveIdentifier ?? null));

	/** The map's current game, when the save is of another one. */
	public readonly otherGame = computed<Game | null>(() => this.continuedGame() === null ? this.games.activeGame() : null);

	private parseSubscription: Subscription | null = null;

	private readonly fileNameSignal = signal<string | null>(null);
	public readonly fileName = this.fileNameSignal.asReadonly();

	private readonly headerSignal = signal<SaveFileHeader | null>(null);

	/** "Update 8 (build 264901)": old saves are told apart by it. */
	public readonly release = computed(() => {
		const header = this.headerSignal();
		return header === null ? null : SaveGameRelease.describe(header);
	});

	/** Saves from before 1.0 name nodes and items differently, so parts may not match. */
	public readonly oldSave = computed(() => {
		const header = this.headerSignal();
		return header !== null && SaveGameRelease.readable(header) && SaveGameRelease.beforeOneZero(header);
	});

	private readonly progressSignal = signal(0);
	public readonly progressPercent = computed(() => Math.floor(this.progressSignal() * 100));

	/** The hint for this computer first; the rest folded away. */
	public readonly folderHints: SaveFolderHint[] = SaveFolderHints.ordered(navigator.userAgent);

	public readonly faCheck = faCheck;
	public readonly faCircleCheck = faCircleCheck;
	public readonly faCopy = faCopy;

	private readonly copiedPathSignal = signal<string | null>(null);
	public readonly copiedPath = this.copiedPathSignal.asReadonly();
	private pathCopiedTimer: ReturnType<typeof setTimeout> | null = null;

	/** A save of another world is best loaded where that world is; loading it here anyway is the second choice. */
	public readonly otherWorld = computed(() => this.tab() === 'save' && this.state() === 'ready' && this.hasMap() && this.worldSignal()?.sameWorld === false);

	public constructor(
		private readonly saveFileService: SaveFileService,
		private readonly mapper: SaveSettingsMapper,
		protected readonly versionManager: VersionManager,
		private readonly worldMapper: SaveWorldMapper,
		private readonly worldNodes: WorldNodesManager,
		private readonly games: GameManager,
		private readonly gameEditor: GameEditor,
		public readonly gameLabels: GameLabels,
		private readonly tierUnlocks: TierUnlockResolver,
		private readonly enabledRecipes: EnabledRecipesResolver,
		private readonly planManager: PlanManager,
		private readonly tabState: CalculatorTabStateService,
		private readonly host: ElementRef<HTMLElement>,
		private readonly clipboard: ClipboardService,
		private readonly transfer: GameWorldTransfer,
	)
	{
	}

	public ngOnInit(): void
	{
		// Opened from inside a panel, it would stay below other panels: each one stacks on its own.
		document.body.append(this.host.nativeElement);
		if (this.mapOnly || !this.canLoadUnlocks()) {
			this.loadMachines = this.loadRecipes = this.loadGenerators = false;
		}
		if (!this.showsTierTab()) {
			this.tabSignal.set('save');
		}
	}

	public showsTierTab(): boolean
	{
		return !this.mapOnly && this.targetName !== null;
	}

	public setTab(tab: ProgressDialogTab): void
	{
		this.tabSignal.set(tab);
	}

	public setTier(tier: number): void
	{
		this.tierSignal.set(tier);
	}

	public openRecipesTab(): void
	{
		this.tabState.setActiveTab('recipes');
		this.close.emit();
	}

	public copySaveFolder(hint: SaveFolderHint): void
	{
		void this.clipboard.copy(hint.path).then(() => {
			this.copiedPathSignal.set(hint.path);
			if (this.pathCopiedTimer !== null) clearTimeout(this.pathCopiedTimer);
			this.pathCopiedTimer = setTimeout(() => this.copiedPathSignal.set(null), 2000);
		}, () => undefined);
	}

	public onFilePicked(event: Event): void
	{
		const input = event.target as HTMLInputElement;
		const file = input.files?.[0];
		input.value = '';
		if (!file) {
			return;
		}

		const data = this.versionManager.activeVersionData();
		if (!data) {
			this.errorSignal.set('The game data of this version is not loaded.');
			this.stateSignal.set('error');
			return;
		}

		this.stateSignal.set('parsing');
		this.fileNameSignal.set(file.name);
		this.headerSignal.set(null);
		this.progressSignal.set(0);
		this.errorSignal.set(null);
		this.resultSignal.set(null);
		this.worldSignal.set(null);
		this.parseSubscription?.unsubscribe();
		void this.saveFileService.readHeader(file).then(header => this.headerSignal.set(header), () => undefined);
		this.parseSubscription = this.saveFileService.parse(file, progress => this.progressSignal.set(progress)).subscribe({
			next: contents => {
				this.resultSignal.set(this.mapper.map(contents.unlocks, data));
				this.worldSignal.set(this.worldMapper.map(contents.world, this.worldNodes.nodes()));
				this.stateSignal.set('ready');
			},
			error: (error: Error) => {
				const header = this.headerSignal();
				this.errorSignal.set(header !== null && !SaveGameRelease.readable(header)
					? `This save is from ${SaveGameRelease.describe(header)}. Only saves from Update 6 or newer can be read: load it in a newer game and save again.`
					: error.message);
				this.stateSignal.set('error');
			},
		});
	}

	/** Opens the version that has the save's world, which loads the save onto its map. */
	public openMatchingVersion(version: Version): void
	{
		const save = this.gameImport();
		if (save !== null) {
			this.transfer.openIn(version, save);
			this.close.emit();
		}
	}

	/** The create page is filled in with the save's world; once created, the save is loaded onto the new version's map. */
	public createVersion(): void
	{
		const save = this.gameImport();
		if (save !== null) {
			this.transfer.create(save);
			this.close.emit();
		}
	}

	public applyLabel(): string
	{
		return this.otherWorld() ? 'Load anyway' : 'Apply';
	}


	public canLoadUnlocks(): boolean
	{
		return this.targetName !== null && this.planBlocker === null;
	}

	public canApply(): boolean
	{
		if (this.tab() === 'tier') {
			return this.canLoadUnlocks() && this.tierResult() !== null;
		}
		return this.state() === 'ready' && (this.loadsUnlocks() || this.loadsMap());
	}

	private loadsUnlocks(): boolean
	{
		return this.canLoadUnlocks() && (this.loadMachines || this.loadRecipes || this.loadGenerators);
	}

	private loadsMap(): boolean
	{
		return this.hasMap() && (this.loadTakenNodes || this.loadCollected || this.loadPlayers);
	}

	public applySettings(): void
	{
		if (this.tab() === 'tier') {
			const tierResult = this.tierResult();
			if (tierResult !== null && this.canApply()) {
				this.apply.emit({
					enabledRecipes: tierResult.enabledRecipes,
					disabledMachines: tierResult.disabledMachines,
					enabledFuels: tierResult.enabledFuels,
				});
			}
			return;
		}
		const result = this.result();
		const world = this.world();
		if (!result || world === null || !this.canApply()) {
			return;
		}
		const save = this.gameImport();
		if (save !== null && this.loadsMap()) {
			const continued = this.continuedGame();
			this.gameEditor.importSave(save, continued ?? (this.gameChoice === 'replace' ? this.otherGame() : null), continued !== null ? 'update' : 'replace');
		}
		this.apply.emit(this.loadsUnlocks() ? {
			...(this.loadRecipes ? {enabledRecipes: result.enabledRecipes} : {}),
			...(this.loadMachines ? {disabledMachines: result.disabledMachines} : {}),
			...(this.loadGenerators ? {enabledFuels: result.enabledFuels} : {}),
		} : null);
	}

	private gameImport(): GameSaveImport | null
	{
		const result = this.result();
		const world = this.world();
		if (result === null || world === null) {
			return null;
		}
		return {
			saveIdentifier: world.saveIdentifier,
			sessionName: result.summary.sessionName,
			takenNodes: this.loadTakenNodes ? world.takenNodes : null,
			collected: this.loadCollected ? world.collected : null,
			players: this.loadPlayers ? world.players : null,
			world: world.world,
		};
	}

	public ngOnDestroy(): void
	{
		this.host.nativeElement.remove();
		this.parseSubscription?.unsubscribe();
		if (this.pathCopiedTimer !== null) clearTimeout(this.pathCopiedTimer);
	}

}
