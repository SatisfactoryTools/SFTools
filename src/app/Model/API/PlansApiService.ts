import {Injectable} from '@angular/core';
import {HttpClient} from '@angular/common/http';
import {Observable} from 'rxjs';
import {env} from '@env/env';
import {NameLimit} from '@src/Model/API/NameLimit';
import {PlanLinkPayload} from '@src/Model/API/Schema/Plans/PlanLinkPayload';
import {PlanSchema} from '@src/Model/API/Schema/Plans/PlanSchema';
import {PlansListResponse} from '@src/Model/API/Schema/Plans/PlansListResponse';
import {CompressedRequest} from '@src/Model/API/CompressedRequest';

@Injectable({providedIn: 'root'})
export class PlansApiService
{

	public constructor(private readonly http: HttpClient)
	{
	}

	public listPlans(versionId: string): Observable<PlansListResponse>
	{
		return this.http.get<PlansListResponse>(this.plansBase(versionId));
	}

	public createPlan(versionId: string, id: string, name: string, folder: string | null, parent: string | null, data: string, linkAccess?: boolean): Observable<PlanSchema>
	{
		return this.http.post<PlanSchema>(this.plansBase(versionId), {id, name: NameLimit.clamp(name), folder, parent, data, linkAccess}, {context: CompressedRequest.context()});
	}

	public getPlan(versionId: string, id: string): Observable<PlanSchema>
	{
		return this.http.get<PlanSchema>(`${this.plansBase(versionId)}/${id}`);
	}

	public updatePlan(versionId: string, id: string, revision: number, fields: {name?: string; data?: string; linkAccess?: boolean}): Observable<PlanSchema>
	{
		return this.http.put<PlanSchema>(`${this.plansBase(versionId)}/${id}`, {...NameLimit.clampFields(fields), revision}, {context: CompressedRequest.context()});
	}

	public getPlanByLink(id: string): Observable<PlanLinkPayload>
	{
		return this.http.get<PlanLinkPayload>(`${env.apiUrl}/v1/plans/${id}`);
	}

	public movePlan(versionId: string, id: string, folder: string | null): Observable<PlanSchema>
	{
		return this.http.post<PlanSchema>(`${this.plansBase(versionId)}/${id}/move`, {folder});
	}

	public movePlanToParent(versionId: string, id: string, parent: string): Observable<PlanSchema>
	{
		return this.http.post<PlanSchema>(`${this.plansBase(versionId)}/${id}/move`, {parent});
	}

	public deletePlan(versionId: string, id: string): Observable<void>
	{
		return this.http.delete<void>(`${this.plansBase(versionId)}/${id}`);
	}

	private plansBase(versionId: string): string
	{
		return `${env.apiUrl}/v1/versions/${versionId}/plans`;
	}

}
