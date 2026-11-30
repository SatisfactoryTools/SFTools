import {Pipe, PipeTransform} from '@angular/core';
import {Plural} from '@src/Model/Plural';

/** `{{ 3 | plural: 'plan' }}` is "3 plans". */
@Pipe({name: 'plural'})
export class PluralPipe implements PipeTransform
{

	public transform(n: number, singular: string, plural?: string): string
	{
		return Plural.count(n, singular, plural);
	}

}
