import {Component, ChangeDetectionStrategy} from '@angular/core';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {faCloud, faCodeCompare, faDesktop} from '@fortawesome/free-solid-svg-icons';
import {ModalComponent} from '@src/Components/Common/ModalComponent';
import {InfoNoteComponent} from '@src/Components/Common/InfoNoteComponent';
import {SettingsDiffRow} from '@src/Components/Settings/SettingsDiffRow';
import {SettingsFieldLabels} from '@src/Components/Settings/SettingsFieldLabels';
import {NodeColors} from '@src/Model/Settings/NodeColors';
import {SettingsFieldLabel} from '@src/Components/Settings/SettingsFieldLabel';
import {HotkeyCatalog} from '@src/Model/Hotkeys/HotkeyCatalog';
import {HotkeyFormatter} from '@src/Model/Hotkeys/HotkeyFormatter';
import {HotkeyOverrides} from '@src/Model/Hotkeys/HotkeyOverrides';
import {SettingsConflictService} from '@src/Model/Settings/SettingsConflictService';
import {Plural} from '@src/Model/Plural';
import {KeyedGroups} from '@src/Model/KeyedGroups';

@Component({
	selector: 'settings-conflict-dialog',
	templateUrl: './SettingsConflictDialogComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [FaIconComponent, InfoNoteComponent, ModalComponent],
	styles: [`
		.conflict-dialog {
			width: min(680px, calc(100vw - 2rem));
			max-height: 90vh;
			display: flex;
			flex-direction: column;
			box-shadow: 0 1rem 3rem rgba(0, 0, 0, 0.5);
		}
		.conflict-body {
			overflow-y: auto;
			padding: 1rem;
			display: flex;
			flex-direction: column;
			gap: 0.75rem;
		}
		.conflict-table {
			--bs-table-color: var(--bs-body-color);
			--bs-table-bg: transparent;
		}
		.conflict-table th {
			font-weight: 600;
		}
		.conflict-table .group-row th {
			font-size: 0.75rem;
			font-weight: 600;
			text-transform: uppercase;
			letter-spacing: 0.04em;
			color: var(--sf-muted);
			padding-top: 0.6rem;
			border-bottom: 0;
		}
		.side-head {
			display: inline-flex;
			align-items: center;
			gap: 0.4rem;
		}
		.side-head.account { color: var(--sf-primary-light); }
		.side-head.device { color: #f7d08a; }
		.swatch {
			display: inline-block;
			width: 14px;
			height: 14px;
			vertical-align: -2px;
			margin-right: 6px;
			border: 1px solid rgba(255, 255, 255, 0.3);
		}
		.card-footer {
			display: flex;
			flex-wrap: wrap;
			gap: 0.5rem;
			justify-content: flex-end;
		}
	`],
})
export class SettingsConflictDialogComponent
{

	public readonly faCodeCompare = faCodeCompare;
	public readonly faCloud = faCloud;
	public readonly faDesktop = faDesktop;

	public constructor(
		public readonly conflictService: SettingsConflictService,
		private readonly hotkeyFormatter: HotkeyFormatter,
	)
	{
	}

	public get rows(): SettingsDiffRow[]
	{
		const conflict = this.conflictService.conflict();
		if (!conflict) {
			return [];
		}
		const {remote, local} = conflict;
		const {nodeAccentColors: remoteColors, ...remoteGraph} = remote.graph;
		const {nodeAccentColors: localColors, ...localGraph} = local.graph;

		return [
			...this.diff('Numbers', remote.numbers, local.numbers, SettingsFieldLabels.NUMBERS),
			...this.diff('Graph', remoteGraph, localGraph, SettingsFieldLabels.GRAPH),
			...this.diffColors(remoteColors, localColors),
			...this.diff('Planner', remote.planner, local.planner, SettingsFieldLabels.PLANNER),
			...this.diff('Map', remote.map, local.map, SettingsFieldLabels.MAP),
			...this.diff('Plan defaults', remote.planDefaults, local.planDefaults, SettingsFieldLabels.PLAN_DEFAULTS),
			...this.diff('Account', remote.account, local.account, SettingsFieldLabels.ACCOUNT),
			...this.diffHotkeys(remote.hotkeys, local.hotkeys),
		];
	}

	public get settingCountLabel(): string
	{
		return Plural.count(this.rows.length, 'setting');
	}

	public get groups(): {name: string; rows: SettingsDiffRow[]}[]
	{
		return [...KeyedGroups.group(this.rows, row => row.group)].map(([name, rows]) => ({name, rows}));
	}

	public acceptRemote(): void
	{
		this.conflictService.acceptRemote();
	}

	public acceptLocal(): void
	{
		this.conflictService.acceptLocal();
	}

	// Compared by the key each action ends up with, not the stored overrides: a factory key on one side and the same key set explicitly on the other is not a real difference.
	private diffHotkeys(remote: HotkeyOverrides, local: HotkeyOverrides): SettingsDiffRow[]
	{
		const rows: SettingsDiffRow[] = [];
		HotkeyCatalog.DEFINITIONS.forEach(definition => {
			const remoteBinding = definition.action in remote ? remote[definition.action] : definition.default;
			const localBinding = definition.action in local ? local[definition.action] : definition.default;
			if (this.hotkeyFormatter.same(remoteBinding, localBinding)) {
				return;
			}
			rows.push({
				group: 'Hotkeys',
				label: definition.label,
				remote: this.hotkeyFormatter.format(remoteBinding) || 'No key',
				local: this.hotkeyFormatter.format(localBinding) || 'No key',
			});
		});
		return rows;
	}

	private diff<T extends object>(
		group: string,
		remote: T,
		local: T,
		labels: Partial<Record<keyof T, SettingsFieldLabel>>,
	): SettingsDiffRow[]
	{
		const keys = new Set<string>([...Object.keys(remote), ...Object.keys(local)]);
		const rows: SettingsDiffRow[] = [];
		keys.forEach(key => {
			const remoteValue = (remote as Record<string, unknown>)[key];
			const localValue = (local as Record<string, unknown>)[key];
			if (JSON.stringify(remoteValue) === JSON.stringify(localValue)) {
				return;
			}
			const field = labels[key as keyof T];
			const format = field?.format ?? ((value: unknown) => typeof value === 'object' ? JSON.stringify(value) : String(value));
			rows.push({
				group,
				label: field?.label ?? SettingsConflictDialogComponent.humanize(key),
				remote: format(remoteValue),
				local: format(localValue),
			});
		});
		return rows;
	}

	private diffColors(remote: NodeColors, local: NodeColors): SettingsDiffRow[]
	{
		const keys = new Set([...Object.keys(remote), ...Object.keys(local)] as (keyof NodeColors)[]);
		const rows: SettingsDiffRow[] = [];
		keys.forEach(key => {
			const remoteValue = remote[key];
			const localValue = local[key];
			if (remoteValue === localValue) {
				return;
			}
			rows.push({
				group: 'Graph colours',
				label: SettingsFieldLabels.NODE_COLORS[key] ?? `${SettingsConflictDialogComponent.humanize(key)} colour`,
				remote: remoteValue,
				local: localValue,
				remoteColor: remoteValue,
				localColor: localValue,
			});
		});
		return rows;
	}

	private static humanize(key: string): string
	{
		const spaced = key.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase();
		return spaced.charAt(0).toUpperCase() + spaced.slice(1);
	}

}
