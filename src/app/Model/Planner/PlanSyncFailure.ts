export interface PlanSyncFailure
{

	readonly offline: boolean;

	/** The server's own explanation, when it gave one (e.g. the plan limit). */
	readonly message: string | null;

}
