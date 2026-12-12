import {Injectable} from '@angular/core';
import {HotkeyAction} from '@src/Model/Hotkeys/HotkeyAction';
import {HotkeyCatalog} from '@src/Model/Hotkeys/HotkeyCatalog';
import {HotkeyDefinition} from '@src/Model/Hotkeys/HotkeyDefinition';
import {HotkeyService} from '@src/Model/Hotkeys/HotkeyService';
import {PlanManager} from '@src/Model/Planner/PlanManager';
import {SearchCommand} from '@src/Model/Search/SearchCommand';
import {SearchCommandSource} from '@src/Model/Search/SearchCommandSource';

/** Every hotkey action that would do something right now, so the search doubles as a command palette. */
@Injectable({providedIn: 'root'})
export class HotkeySearchCommands implements SearchCommandSource
{

	/** The search itself, keys that only make sense as keys, and the ones listed as pages already. */
	private static readonly HIDDEN: ReadonlySet<HotkeyAction> = new Set<HotkeyAction>([
		'app.search',
		'app.searchSlash',
		'app.searchAlt',
		'app.back',
		'app.settings',
		'app.home',
		'planner.redoAlt',
		'planner.cancel',
	]);

	/** The planner answers these keys even with nothing open (it shows the Plans panel first), so the search checks for itself. */
	private static readonly NEEDS_OPEN_PLAN_OR_FOLDER: ReadonlySet<HotkeyAction> = new Set<HotkeyAction>([
		'plans.rename',
		'plans.clone',
		'plans.share',
		'plans.delete',
	]);

	private static readonly NEEDS_OPEN_PLAN: ReadonlySet<HotkeyAction> = new Set<HotkeyAction>([
		'plans.pickPlanIcon',
		'plans.resetPlanIcon',
	]);

	public constructor(
		private readonly hotkeys: HotkeyService,
		private readonly planManager: PlanManager,
	)
	{
	}

	public searchCommands(): SearchCommand[]
	{
		return HotkeyCatalog.DEFINITIONS
			.filter(definition => this.applies(definition.action))
			.map(definition => this.command(definition));
	}

	private applies(action: HotkeyAction): boolean
	{
		if (HotkeySearchCommands.HIDDEN.has(action) || this.hotkeys.availability(action) !== 'ready') {
			return false;
		}
		if (HotkeySearchCommands.NEEDS_OPEN_PLAN.has(action)) {
			return this.planManager.activePlan() !== null && !this.planManager.activePlanReadOnly();
		}
		if (HotkeySearchCommands.NEEDS_OPEN_PLAN_OR_FOLDER.has(action)) {
			return this.planManager.activePlan() !== null || this.planManager.activeFolder() !== null;
		}
		return true;
	}

	private command(definition: HotkeyDefinition): SearchCommand
	{
		return {
			id: definition.action,
			type: 'action',
			label: definition.label,
			detail: this.detail(definition),
			keywords: definition.keywords,
			kindLabel: definition.group === 'panels' ? 'Panel' : definition.group === 'calculator' ? 'Tab' : 'Action',
			hotkey: definition.action,
			run: () => this.hotkeys.run(definition.action),
		};
	}

	private detail(definition: HotkeyDefinition): string | null
	{
		if (definition.group === 'calculator') {
			return 'Production request tab';
		}
		return definition.hint ?? null;
	}

}
