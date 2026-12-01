import {HelpTopicId} from '@src/Model/Help/HelpTopicId';

/** A former panel that now lives as a tab inside another one; focusing it opens the host on that tab. */
export interface PanelAlias
{
	readonly id: string;
	readonly panelId: string;
	readonly label: string;
	readonly helpTopic: HelpTopicId;
	activate(): void;
	isActive(): boolean;
}
