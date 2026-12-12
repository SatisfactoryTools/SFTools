import {FolderContents} from '@src/Model/Planner/FolderContents';
import {Plural} from '@src/Model/Plural';

/** One wording for a folder's size, wherever it is shown. */
export class FolderContentsText
{

	public static plans(contents: FolderContents): string
	{
		const plans = Plural.count(contents.plans, 'plan');
		return contents.subplans > 0 ? `${plans} (+${Plural.count(contents.subplans, 'subplan')})` : plans;
	}

	public static withFolders(contents: FolderContents): string
	{
		const plans = FolderContentsText.plans(contents);
		return contents.folders > 0 ? `${plans} · ${Plural.count(contents.folders, 'subfolder')}` : plans;
	}

	public static isEmpty(contents: FolderContents): boolean
	{
		return contents.plans === 0 && contents.subplans === 0;
	}

}
