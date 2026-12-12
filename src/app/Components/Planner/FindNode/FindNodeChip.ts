import {IconDefinition} from '@fortawesome/free-solid-svg-icons';
import {FindNodeFilter} from '@src/Components/Planner/FindNode/FindNodeFilter';

export interface FindNodeChip
{

	readonly id: FindNodeFilter;
	readonly label: string;
	readonly icon: IconDefinition | null;

}
