import {Observable, of} from 'rxjs';
import {ConflictResolution} from '@src/Model/Sync/ConflictResolution';
import {ConflictResolver} from '@src/Model/Sync/ConflictResolver';
import {VisitedShare} from '@src/Model/Shares/VisitedShare';
import {VisitedShareStore} from '@src/Model/Shares/VisitedShareStore';

export class MergeVisitedSharesConflictResolver implements ConflictResolver<VisitedShareStore>
{

	/** The server enforces the same cap on PUT. */
	public static readonly CAP = 20;

	public resolve({local, remote}: ConflictResolution<VisitedShareStore>): Observable<VisitedShareStore>
	{
		const byShare = new Map<string, VisitedShare>();
		[...remote.shares, ...local.shares].forEach(entry => {
			const existing = byShare.get(entry.share);
			if (!existing || entry.visitedAt > existing.visitedAt) {
				byShare.set(entry.share, entry);
			}
		});
		const merged = [...byShare.values()]
			.sort((a, b) => b.visitedAt.localeCompare(a.visitedAt))
			.slice(0, MergeVisitedSharesConflictResolver.CAP);
		return of({shares: merged});
	}

}
