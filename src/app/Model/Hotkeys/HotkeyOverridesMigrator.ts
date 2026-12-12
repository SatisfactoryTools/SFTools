import {HotkeyAction} from '@src/Model/Hotkeys/HotkeyAction';
import {HotkeyBinding} from '@src/Model/Hotkeys/HotkeyBinding';
import {HotkeyCatalog} from '@src/Model/Hotkeys/HotkeyCatalog';
import {HotkeyFormatter} from '@src/Model/Hotkeys/HotkeyFormatter';
import {HotkeyMerge} from '@src/Model/Hotkeys/HotkeyMerge';
import {HotkeyOverrides} from '@src/Model/Hotkeys/HotkeyOverrides';

/** Settings are saved whole, so overrides of merged actions are rewritten on read and the old ids disappear with the next save. */
export class HotkeyOverridesMigrator
{

	private static readonly MERGES: readonly HotkeyMerge[] = [
		{target: 'plans.rename', sources: ['plans.renamePlan', 'plans.renameFolder']},
		{target: 'plans.clone', sources: ['plans.clonePlan', 'plans.cloneFolder']},
		{target: 'plans.share', sources: ['plans.sharePlan', 'plans.shareFolder']},
		{target: 'plans.delete', sources: ['plans.deletePlan', 'plans.deleteFolder']},
		{target: 'graph.disableItem', sources: ['graph.disableRecipe', 'graph.disableFuel', 'graph.disableByproduct', 'graph.disableResource']},
		{target: 'graph.disableMachine', sources: ['graph.disableMachine', 'graph.disableGenerator']},
		{target: 'graph.removeItem', sources: ['graph.removeProduct', 'graph.removeInput']},
	];

	/** Factory keys of the retired actions, so an untouched default still counts as "had a key". */
	private static readonly RETIRED_DEFAULTS: Record<string, HotkeyBinding> = {
		'plans.renamePlan': {key: 'F2', shift: true},
		'plans.clonePlan': {key: 'd', ctrl: true},
		'plans.sharePlan': {key: 's', ctrl: true, shift: true},
		'plans.deletePlan': {key: 'Delete', ctrl: true},
	};

	/**
	 * Actions that got a new or different factory key (web-safe keys, Ctrl+K search, `?` sheet, Settings on Ctrl+,).
	 * Untouched ones simply follow the new key, but where the user already put that key on another action, theirs stays
	 * and the new default is left unbound.
	 */
	private static readonly MOVED_DEFAULTS: readonly HotkeyAction[] = [
		'plans.newPlan',
		'plans.newFolder',
		'plans.rename',
		'app.search',
		'app.searchSlash',
		'app.searchAlt',
		'app.shortcuts',
		'app.settings',
	];

	public static migrate(overrides: HotkeyOverrides): HotkeyOverrides
	{
		const result = HotkeyOverridesMigrator.mergeRetired(overrides);
		const formatter = new HotkeyFormatter();
		const taken = new Set(Object.values(result)
			.filter((binding): binding is HotkeyBinding => binding !== null && binding !== undefined)
			.map(binding => formatter.signature(binding)));
		HotkeyOverridesMigrator.MOVED_DEFAULTS.forEach(action => {
			const factory = HotkeyCatalog.definition(action)?.default ?? null;
			if (!(action in result) && factory !== null && taken.has(formatter.signature(factory))) {
				result[action] = null;
			}
		});
		return result;
	}

	private static mergeRetired(overrides: HotkeyOverrides): HotkeyOverrides
	{
		const result = {...overrides};
		const formatter = new HotkeyFormatter();
		HotkeyOverridesMigrator.MERGES.forEach(merge => {
			if (!merge.sources.some(source => source in overrides)) {
				return;
			}
			const inherited = HotkeyOverridesMigrator.inherited(merge, overrides);
			merge.sources.forEach(source => delete result[source]);
			if (merge.target in overrides && !merge.sources.includes(merge.target)) {
				return;
			}
			const factory = HotkeyCatalog.definition(merge.target)?.default ?? null;
			const unchanged = inherited === null || factory === null
				? inherited === factory
				: formatter.signature(inherited) === formatter.signature(factory);
			if (!unchanged) {
				result[merge.target] = inherited;
			}
		});
		return result;
	}

	/** A key the user picked beats a factory key that was merely left alone; a factory key left alone follows today's factory key. */
	private static inherited(merge: HotkeyMerge, overrides: HotkeyOverrides): HotkeyBinding | null
	{
		const picked = merge.sources.map(source => overrides[source] ?? null).find(binding => binding !== null);
		if (picked) {
			return picked;
		}
		const keptFactoryKey = merge.sources.some(source => !(source in overrides) && HotkeyOverridesMigrator.RETIRED_DEFAULTS[source] !== undefined);
		return keptFactoryKey ? HotkeyCatalog.definition(merge.target)?.default ?? null : null;
	}

}
