import {ShareType} from '@src/Model/API/Schema/Shares/ShareType';
import {PortableFolderNode} from '@src/Model/Shares/PortableFolderNode';
import {PortablePlanNode} from '@src/Model/Shares/PortablePlanNode';

/** Exactly one of `id` (a server-side folder/plan, needs auth) and `root` (the tree itself, anonymous) is sent. */
export interface ShareCreateRequest
{
	version: string;
	type: ShareType;
	id?: string;
	root?: PortableFolderNode | PortablePlanNode;
}
