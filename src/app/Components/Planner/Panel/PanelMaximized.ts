import {PanelSide} from '@src/Components/Planner/Panel/PanelSide';

export type PanelMaximized = {readonly kind: 'side'; readonly side: PanelSide} | {readonly kind: 'group'; readonly groupId: string};
