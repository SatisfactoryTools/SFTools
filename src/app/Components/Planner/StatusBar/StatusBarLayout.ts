import {StatusBarStatsMode} from '@src/Components/Planner/StatusBar/StatusBarStatsMode';

export interface StatusBarLayout
{
	readonly stats: StatusBarStatsMode;
	/** label = icon and text, icon = icon only, none = hidden. */
	readonly spot: 'label' | 'icon' | 'none';
	readonly shortState: boolean;
}
