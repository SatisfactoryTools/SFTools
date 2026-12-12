/** Thrown inside a sync run when the server holds a newer copy of a plan than the one this edit was based on. */
export class PlanRevisionConflict extends Error
{

	public constructor(public readonly planId: string)
	{
		super(`Plan ${planId} was changed elsewhere`);
	}

}
