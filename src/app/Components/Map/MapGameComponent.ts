import {ChangeDetectionStrategy, Component, computed, EventEmitter, Output} from '@angular/core';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {faCheck, faFileImport, faGamepad, faTriangleExclamation} from '@fortawesome/free-solid-svg-icons';
import {BsDropdownModule} from 'ngx-bootstrap/dropdown';
import {AppTooltipDirective} from '@src/Components/Common/AppTooltipDirective';
import {Game} from '@src/Model/Game/Game';
import {GameEditor} from '@src/Model/Game/GameEditor';
import {GameLabels} from '@src/Model/Game/GameLabels';
import {GameManager} from '@src/Model/Game/GameManager';
import {ConfirmDialogService} from '@src/Components/Common/ConfirmDialogService';
import {Version} from '@src/Model/API/Schema/Version';
import {WorldSettingsLabels} from '@src/Model/Data/WorldSettingsLabels';
import {GameSaveImport} from '@src/Model/Game/GameSaveImport';
import {GameWorldTransfer} from '@src/Model/Game/GameWorldTransfer';
import {WorldNodesManager} from '@src/Model/Map/WorldNodesManager';

/** The one place the map names the game: most people only ever see their save's name here. */
@Component({
	selector: 'map-game',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [FaIconComponent, BsDropdownModule, AppTooltipDirective],
	template: `
		@if (games.activeGame(); as game) {
			<!-- container="body": a map in a panel would clip the menu. -->
			<div class="btn-group shadow-sm" dropdown container="body" placement="bottom left">
				<button
					type="button"
					class="btn btn-sm btn-dark dropdown-toggle game-toggle"
					dropdownToggle
					[attr.aria-label]="otherWorld() ? 'Your game, its world differs from this version' : 'Your game'"
				>
					<fa-icon [icon]="faGamepad" class="me-1"></fa-icon><span class="game-name">{{ labels.name(game) }}</span>
					@if (otherWorld()) {
						<fa-icon [icon]="faTriangleExclamation" class="text-warning ms-1 world-badge"></fa-icon>
					}
				</button>
				<div *dropdownMenu class="dropdown-menu" role="menu" style="min-width: 240px; max-width: 320px">
					<span class="dropdown-item-text small text-secondary">{{ labels.loaded(game) }}</span>
					@if (otherWorld() && game.world; as world) {
						<span class="dropdown-item-text small text-warning text-wrap">
							<fa-icon [icon]="faTriangleExclamation"></fa-icon>
							This save has another world ({{ describe(world) }}), so the map shows other nodes than your game.
						</span>
						@if (matchingVersion(); as version) {
							<button type="button" class="dropdown-item text-wrap" role="menuitem" (click)="openIn(version)">Open it in &ldquo;{{ version.name }}&rdquo;</button>
						} @else if (canCreate()) {
							<button type="button" class="dropdown-item text-wrap" role="menuitem" (click)="createVersion()">Create a version with this world</button>
						}
					}
					@if (games.games().length > 1) {
						<div class="dropdown-divider"></div>
						@for (other of games.games(); track other.id) {
							<button type="button" class="dropdown-item d-flex align-items-center gap-2" role="menuitem" (click)="select(other)">
								<fa-icon [icon]="faCheck" [fixedWidth]="true" [style.visibility]="other.id === game.id ? 'visible' : 'hidden'"></fa-icon>
								<span class="text-truncate">{{ labels.name(other) }}</span>
							</button>
						}
					}
					<div class="dropdown-divider"></div>
					<button type="button" class="dropdown-item" role="menuitem" (click)="load.emit()">Load a newer save&hellip;</button>
					<button type="button" class="dropdown-item" role="menuitem" (click)="remove(game)">Remove this game</button>
				</div>
			</div>
		} @else {
			<button
				type="button"
				class="btn btn-sm btn-dark shadow-sm load-button"
				tooltip="Load taken nodes, collected items and players from your save" placement="bottom" container="body"
				(click)="load.emit()"
			><fa-icon [icon]="faFileImport" class="me-1"></fa-icon>Load your save</button>
		}
	`,
	styles: `
		.game-toggle {
			display: inline-flex;
			align-items: center;
			max-width: 200px;
		}
		.load-button {
			white-space: nowrap;
		}
		.game-name {
			overflow: hidden;
			text-overflow: ellipsis;
			white-space: nowrap;
		}
	`,
})
export class MapGameComponent
{

	public readonly faCheck = faCheck;
	public readonly faFileImport = faFileImport;
	public readonly faGamepad = faGamepad;
	public readonly faTriangleExclamation = faTriangleExclamation;

	@Output() public readonly load = new EventEmitter<void>();

	/** Loaded from a save whose world differs from this version's: games loaded before the world was kept never show it. */
	public readonly otherWorld = computed(() => {
		const world = this.games.activeGame()?.world;
		const versionWorld = this.worldNodes.world();
		return world !== undefined && versionWorld !== null && !WorldSettingsLabels.same(world, versionWorld);
	});

	public readonly matchingVersion = computed<Version | null>(() => {
		const world = this.games.activeGame()?.world;
		return this.otherWorld() && world !== undefined ? this.transfer.matchingVersion(world) : null;
	});

	public readonly canCreate = computed(() => {
		const world = this.games.activeGame()?.world;
		return this.otherWorld() && world !== undefined && this.transfer.canCreate(world);
	});

	public constructor(
		private readonly confirmDialog: ConfirmDialogService,
		public readonly games: GameManager,
		public readonly labels: GameLabels,
		private readonly editor: GameEditor,
		private readonly worldNodes: WorldNodesManager,
		private readonly transfer: GameWorldTransfer,
	)
	{
	}

	public describe(world: NonNullable<Game['world']>): string
	{
		return WorldSettingsLabels.describe(world);
	}

	public openIn(version: Version): void
	{
		const save = this.activeImport();
		if (save !== null) {
			this.transfer.openIn(version, save);
		}
	}

	public createVersion(): void
	{
		const save = this.activeImport();
		if (save !== null) {
			this.transfer.create(save);
		}
	}

	/** What the game holds now, marks by hand included: node names are the same in every world. */
	private activeImport(): GameSaveImport | null
	{
		const game = this.games.activeGame();
		if (game === null || game.world === undefined) {
			return null;
		}
		return {
			saveIdentifier: game.saveIdentifier,
			sessionName: game.sessionName,
			takenNodes: [...this.games.taken()],
			collected: [...this.games.collected()],
			players: game.players,
			world: game.world,
		};
	}

	public select(game: Game): void
	{
		this.editor.select(game.id);
	}

	public async remove(game: Game): Promise<void>
	{
		if (await this.confirmDialog.ask({message: `Remove "${this.labels.name(game)}" from the map? Its taken nodes and collected items are forgotten; your plans stay.`, confirmLabel: 'Remove', danger: true})) {
			this.editor.remove(game.id);
		}
	}

}
