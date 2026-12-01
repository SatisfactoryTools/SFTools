import {IconDefinition} from '@fortawesome/fontawesome-svg-core';
import {ResultsTab} from '@src/Components/Planner/Panels/Results/ResultsTab';
import {HelpTopicId} from '@src/Model/Help/HelpTopicId';
import {HotkeyAction} from '@src/Model/Hotkeys/HotkeyAction';

export interface ResultsTabDefinition
{
	readonly id: ResultsTab;
	readonly label: string;
	readonly icon: IconDefinition;
	readonly helpTopic: HelpTopicId;
	/** Summary has none: the panel's own key opens it. */
	readonly hotkey: HotkeyAction | null;
}
