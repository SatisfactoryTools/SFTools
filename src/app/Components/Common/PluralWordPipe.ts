import {Pipe, PipeTransform} from '@angular/core';
import {Plural} from '@src/Model/Plural';

/** `{{ 3 | pluralWord: 'was' : 'were' }}` is "were": the word alone, without the number. */
@Pipe({name: 'pluralWord'})
export class PluralWordPipe implements PipeTransform
{

	public transform(n: number, singular: string, plural?: string): string
	{
		return Plural.word(n, singular, plural);
	}

}
