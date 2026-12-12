import {Injectable, Signal} from '@angular/core';
import {toSignal} from '@angular/core/rxjs-interop';
import {ActivatedRoute, Router} from '@angular/router';
import {map} from 'rxjs/operators';
import {CodexLink} from '@src/Components/Codex/CodexLink';
import {CodexNavigation} from '@src/Components/Codex/CodexNavigation';
import {CodexSlugs} from '@src/Components/Codex/CodexSlugs';

@Injectable()
export class PanelCodexNavigation extends CodexNavigation
{

	public readonly path: Signal<string>;
	public readonly show: Signal<string | null>;
	// Prefixed: the planner URL carries other panels' state too.
	protected readonly showParam = 'codexShow';

	public constructor(router: Router, route: ActivatedRoute, slugs: CodexSlugs)
	{
		super(router, route, slugs);
		this.path = toSignal(
			route.queryParamMap.pipe(map(params => params.get('codex') ?? '')),
			{initialValue: route.snapshot.queryParamMap.get('codex') ?? ''},
		);
		this.show = toSignal(
			route.queryParamMap.pipe(map(params => params.get('codexShow'))),
			{initialValue: route.snapshot.queryParamMap.get('codexShow')},
		);
	}

	protected linkFor(path: string): CodexLink
	{
		return {
			commands: [],
			queryParams: {codex: path === '' ? null : path, codexShow: null},
			queryParamsHandling: 'merge',
		};
	}

}
