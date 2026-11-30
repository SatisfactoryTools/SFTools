import {Observable} from 'rxjs';
import {RevisionedDocumentSchema} from '@src/Model/API/Schema/RevisionedDocumentSchema';

export interface RevisionedDocumentApi
{

	get(): Observable<RevisionedDocumentSchema>;

	save(data: string, revision: number): Observable<RevisionedDocumentSchema>;

}
