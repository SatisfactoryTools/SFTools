import {Injectable, OnDestroy} from '@angular/core';
import {ActivatedRoute, Router} from '@angular/router';
import {CodexNavigation} from '@src/Components/Codex/CodexNavigation';
import {PanelLayoutService} from '@src/Components/Planner/Panel/PanelLayoutService';
import {PlannerPanelHost} from '@src/Model/Planner/PlannerPanelHost';
import {PlannerPanelOpener} from '@src/Model/Planner/PlannerPanelOpener';

@Injectable()
export class PlannerPanelLinks implements PlannerPanelOpener, OnDestroy
{

	public constructor(
		private readonly host: PlannerPanelHost,
		private readonly codexNavigation: CodexNavigation,
		private readonly panelLayout: PanelLayoutService,
		private readonly router: Router,
		private readonly route: ActivatedRoute,
	)
	{
		host.register(this);
	}

	public ngOnDestroy(): void
	{
		this.host.unregister(this);
	}

	public openCodex(path: string): void
	{
		void this.codexNavigation.navigate(path);
		// The panel may be closed, or behind another tab: the URL alone would change nothing visible.
		this.panelLayout.focusPanel('codex');
	}

	public openHelp(path: string): void
	{
		void this.router.navigate([], {relativeTo: this.route, queryParams: {help: path}, queryParamsHandling: 'merge'});
		this.panelLayout.focusPanel('help');
	}

}
