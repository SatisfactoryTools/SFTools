import {ResourceWeightModeOption} from '@src/Components/Planner/Panels/Calculator/Tabs/Resources/ResourceWeightModeOption';

export class ResourceWeightModeOptions
{

	public static readonly ALL: readonly ResourceWeightModeOption[] = [
		{mode: 'map', label: 'Automatic (from map resources)', description: 'The most common resource on the map has weight 1. Rarer ones weigh more. Unlimited resources, like water, weigh 0.01.'},
		{mode: 'limits', label: 'Automatic (from limits)', description: 'The resource with the largest limit has weight 1. Rarer ones weigh more. Unlimited resources weigh 0.01.'},
		{mode: 'equal', label: 'All equal', description: 'Every resource has weight 1. The plan mines as little as possible.'},
		{mode: 'manual', label: 'Manual', description: 'Your own weights. They start from the previous mode\'s values.'},
	];

}
