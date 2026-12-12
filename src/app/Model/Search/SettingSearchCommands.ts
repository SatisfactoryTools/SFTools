import {Injectable} from '@angular/core';
import {Router} from '@angular/router';
import {faSliders} from '@fortawesome/free-solid-svg-icons';
import {SettingsFieldLabel} from '@src/Components/Settings/SettingsFieldLabel';
import {SettingsFieldLabels} from '@src/Components/Settings/SettingsFieldLabels';
import {SettingsJumpService} from '@src/Components/Settings/SettingsJumpService';
import {SettingsSectionCatalog} from '@src/Components/Settings/SettingsSectionCatalog';
import {SettingsCategory} from '@src/Model/Settings/SettingsCategory';
import {SearchCommand} from '@src/Model/Search/SearchCommand';
import {SearchCommandSource} from '@src/Model/Search/SearchCommandSource';

/** Every setting by its label: picking one opens its section with the setting scrolled into view and flashing. */
@Injectable({providedIn: 'root'})
export class SettingSearchCommands implements SearchCommandSource
{

	private readonly commands: SearchCommand[];

	public constructor(
		private readonly router: Router,
		private readonly jump: SettingsJumpService,
	)
	{
		this.commands = [
			...this.fromLabels('numbers', SettingsFieldLabels.NUMBERS),
			...this.fromLabels('graph', SettingsFieldLabels.GRAPH),
			...Object.entries(SettingsFieldLabels.NODE_COLORS).map(([key, label]) => this.command('graph', 'nodeAccentColors', label, key)),
			...this.fromLabels('planner', SettingsFieldLabels.PLANNER),
			...this.fromLabels('map', SettingsFieldLabels.MAP),
			...this.fromLabels('planDefaults', SettingsFieldLabels.PLAN_DEFAULTS),
			...this.fromLabels('account', SettingsFieldLabels.ACCOUNT),
		];
	}

	public searchCommands(): SearchCommand[]
	{
		return this.commands;
	}

	private fromLabels(category: SettingsCategory, labels: Record<string, SettingsFieldLabel>): SearchCommand[]
	{
		return Object.entries(labels).map(([field, label]) => this.command(category, field, label.label));
	}

	private command(category: SettingsCategory, field: string, label: string, key: string | null = null): SearchCommand
	{
		const section = SettingsSectionCatalog.CATEGORY_SECTIONS[category];
		const target = SettingsJumpService.keyOf(category, field, key);
		return {
			id: `setting:${target}`,
			type: 'setting',
			label,
			detail: `Settings › ${SettingsSectionCatalog.labelOf(section)}`,
			icon: faSliders,
			run: () => {
				this.jump.request(target);
				void this.router.navigate(['/settings', section]);
			},
		};
	}

}
