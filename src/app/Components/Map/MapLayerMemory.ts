import {AppStorage} from '@src/Model/Storage/AppStorage';

/** Where a map remembers the layers last picked: one entry per version. */
export interface MapLayerMemory
{
	readonly storage: AppStorage;
	readonly versionId: string;
}
