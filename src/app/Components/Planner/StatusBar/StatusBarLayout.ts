import {StatusBarStatsMode} from '@src/Components/Planner/StatusBar/StatusBarStatsMode';

export interface StatusBarLayout
{
	readonly stats: StatusBarStatsMode;
	readonly spotLabel: boolean;
	readonly stateText: boolean;
}
