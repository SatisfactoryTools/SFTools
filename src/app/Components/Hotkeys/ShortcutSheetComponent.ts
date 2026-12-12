import {Component, ChangeDetectionStrategy, computed} from '@angular/core';
import {RouterLink} from '@angular/router';
import {ModalComponent} from '@src/Components/Common/ModalComponent';
import {ShortcutSheetGroup} from '@src/Components/Hotkeys/ShortcutSheetGroup';
import {ShortcutSheetService} from '@src/Components/Hotkeys/ShortcutSheetService';
import {HotkeyCatalog} from '@src/Model/Hotkeys/HotkeyCatalog';
import {HotkeyFormatter} from '@src/Model/Hotkeys/HotkeyFormatter';
import {HotkeyService} from '@src/Model/Hotkeys/HotkeyService';

@Component({
	selector: 'shortcut-sheet',
	templateUrl: './ShortcutSheetComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [ModalComponent, RouterLink],
	styles: `
		.sheet {
			width: min(920px, calc(100vw - 2rem));
			max-height: calc(100vh - 2rem);
			display: flex;
			flex-direction: column;
		}
		.sheet-body {
			overflow-y: auto;
			columns: 2 360px;
			column-gap: 2rem;
		}
		.sheet-body:focus-visible {
			outline: none !important;
		}
		.sheet-group {
			break-inside: avoid;
			margin-bottom: 1rem;
		}
		.sheet-group h6 {
			font-size: 0.8rem;
			text-transform: uppercase;
			letter-spacing: 0.04em;
			color: #b4c2cf;
			margin-bottom: 0.35rem;
		}
		.sheet-row {
			display: flex;
			align-items: baseline;
			justify-content: space-between;
			gap: 1rem;
			padding: 0.15rem 0;
			border-bottom: 1px solid rgba(255, 255, 255, 0.06);
			font-size: 0.875rem;
		}
		kbd {
			font-size: 0.75rem;
			padding: 0.1rem 0.4rem;
			background: #1b2631;
			border: 1px solid #3a4958;
			color: #dfe5ec;
			white-space: nowrap;
			font-family: inherit;
		}
	`,
})
export class ShortcutSheetComponent
{

	public readonly groups = computed<ShortcutSheetGroup[]>(() => {
		const bindings = this.hotkeys.bindings();
		return HotkeyCatalog.GROUPS
			.map(group => ({
				label: group.label,
				description: group.description,
				rows: HotkeyCatalog.definitionsOf(group.group)
					.filter(definition => bindings.has(definition.action))
					.map(definition => ({label: definition.label, key: this.formatter.format(bindings.get(definition.action) ?? null)})),
			}))
			.filter(group => group.rows.length > 0);
	});

	public constructor(
		public readonly sheet: ShortcutSheetService,
		private readonly hotkeys: HotkeyService,
		private readonly formatter: HotkeyFormatter,
	)
	{
	}

}
