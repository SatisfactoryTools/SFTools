import {IconDefinition} from '@fortawesome/fontawesome-svg-core';
import {CalculatorTab} from '@src/Components/Planner/Panels/Calculator/CalculatorTab';
import {HelpTopicId} from '@src/Model/Help/HelpTopicId';
import {HotkeyAction} from '@src/Model/Hotkeys/HotkeyAction';

export interface CalculatorTabDefinition
{
	readonly id: CalculatorTab;
	readonly label: string;
	readonly icon: IconDefinition;
	readonly hotkey: HotkeyAction;
	readonly helpTopic: HelpTopicId;
}
