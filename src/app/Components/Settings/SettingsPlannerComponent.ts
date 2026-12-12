import {Component, ChangeDetectionStrategy} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {CalculatorTab} from '@src/Components/Planner/Panels/Calculator/CalculatorTab';
import {CalculatorTabDefinition} from '@src/Components/Planner/Panels/Calculator/CalculatorTabDefinition';
import {CalculatorTabDefinitions} from '@src/Components/Planner/Panels/Calculator/CalculatorTabDefinitions';
import {RailSize} from '@src/Model/Settings/RailSize';
import {ShareLinkMode} from '@src/Model/Settings/ShareLinkMode';
import {PlannerSettings} from '@src/Model/Settings/PlannerSettings';
import {SettingsManager} from '@src/Model/Settings/SettingsManager';
import {TabLabelsMode} from '@src/Model/Settings/TabLabelsMode';
import {UnmakeableItemsDisplay} from '@src/Model/Settings/UnmakeableItemsDisplay';
import {SettingResetButtonComponent} from '@src/Components/Settings/SettingResetButtonComponent';
import {SettingsSectionComponent} from '@src/Components/Settings/SettingsSectionComponent';
import {SettingOption} from '@src/Components/Settings/SettingOption';
import {SettingOptions} from '@src/Components/Settings/SettingOptions';
import {faTableColumns} from '@fortawesome/free-solid-svg-icons';
import {ConfirmDialogService} from '@src/Components/Common/ConfirmDialogService';
import {SettingsFieldRef} from '@src/Components/Settings/SettingsFieldRef';
import {SettingsMoreComponent} from '@src/Components/Settings/SettingsMoreComponent';
import {PlannerLayoutModeService} from '@src/Components/Planner/Panel/PlannerLayoutModeService';

@Component({
	selector: 'settings-planner',
	templateUrl: './SettingsPlannerComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [FaIconComponent, FormsModule, SettingResetButtonComponent, SettingsSectionComponent, SettingsMoreComponent],
	styles: [`
		.more-tabs-grid {
			max-width: 480px;
			display: grid;
			grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
			column-gap: 1rem;
		}
	`],
})
export class SettingsPlannerComponent
{

	public readonly sectionIcon = faTableColumns;

	public readonly moreTabsFields: readonly SettingsFieldRef[] = [{category: 'planner', field: 'moreTabs'}];

	public readonly tabsAndBarsFields: readonly SettingsFieldRef[] = [
		{category: 'planner', field: 'railSize'},
		{category: 'planner', field: 'tabLabels'},
		{category: 'planner', field: 'tabBadges'},
		{category: 'planner', field: 'groupTabs'},
		{category: 'planner', field: 'moreTabs'},
	];

	public readonly unmakeableItemsOptions: SettingOption<UnmakeableItemsDisplay>[] = [
		{
			value: 'show',
			label: 'Show all items',
			description: 'Item lists show every item, even those the plan cannot produce.',
		},
		{
			value: 'strike',
			label: 'Cross out items the plan cannot produce',
			description: 'Items that no enabled recipe or generator can produce are crossed out and moved to the end of the list.',
		},
		{
			value: 'hide',
			label: 'Hide items the plan cannot produce (no spoilers)',
			description: 'Items that no enabled recipe or generator can produce are not shown.',
		},
	];

	public constructor(
		private readonly settings: SettingsManager,
		private readonly confirmDialog: ConfirmDialogService,
		public readonly layoutMode: PlannerLayoutModeService,
	)
	{
	}

	public get planner(): PlannerSettings
	{
		return this.settings.planner();
	}

	public set<K extends keyof PlannerSettings>(key: K, value: PlannerSettings[K]): void
	{
		const patch: Partial<PlannerSettings> = {};
		patch[key] = value;
		this.settings.updatePlanner(patch);
	}

	public readonly railSizeOptions: {value: RailSize; label: string}[] = [
		{value: 'tiny', label: 'Tiny'},
		{value: 'small', label: 'Small'},
		{value: 'normal', label: 'Normal'},
		{value: 'large', label: 'Large'},
		{value: 'huge', label: 'Huge'},
	];

	public readonly tabLabelsOptions: SettingOption<TabLabelsMode>[] = [
		{value: 'auto', label: 'Fit to width', description: 'Labels when they fit. When they don\'t, the last tabs move under More first, then counts go, then labels.'},
		{value: 'icons', label: 'Icons only', description: 'Icons, with a label only on the open tab.'},
		{value: 'labels', label: 'Always labels', description: 'A label on every tab, on more rows when needed.'},
	];

	public get tabLabelsDescription(): string
	{
		return SettingOptions.describe(this.tabLabelsOptions, this.planner.tabLabels);
	}

	public readonly tabDefinitions: readonly CalculatorTabDefinition[] = CalculatorTabDefinitions.ALL;

	public isMainTab(tab: CalculatorTab): boolean
	{
		return !this.settings.planner().moreTabs.includes(tab);
	}

	/** The strip always keeps at least one tab of its own next to More. */
	public isLastMainTab(tab: CalculatorTab): boolean
	{
		return this.isMainTab(tab) && this.tabDefinitions.filter(definition => this.isMainTab(definition.id)).length === 1;
	}

	public setMainTab(tab: CalculatorTab, main: boolean): void
	{
		const moreTabs = this.settings.planner().moreTabs.filter(id => id !== tab);
		this.settings.updatePlanner({moreTabs: main ? moreTabs : [...moreTabs, tab]});
	}

	public readonly shareLinkOptions: SettingOption<ShareLinkMode>[] = [
		{value: 'snapshot', label: 'Send a snapshot', description: 'A copy of the plan as it is now. It never changes. Works without an account.'},
		{value: 'live', label: 'Send the plan itself', description: 'The other person sees it read-only, with your later changes. Folders and plans saved only on this device are still sent as a snapshot.'},
		{value: 'ask', label: 'Ask each time', description: 'Share opens a window where you pick the kind of link.'},
	];

	public get shareLinkDescription(): string
	{
		return SettingOptions.describe(this.shareLinkOptions, this.planner.shareLink);
	}

	public get unmakeableItemsDescription(): string
	{
		return SettingOptions.describe(this.unmakeableItemsOptions, this.planner.unmakeableItems);
	}

	public async resetPanels(): Promise<void>
	{
		if (await this.confirmDialog.ask({message: 'Reset all planner panel positions and sizes?', confirmLabel: 'Reset', danger: true})) {
			this.settings.updatePanels(null);
		}
	}

}
