import {Directive, HostBinding, HostListener, Input} from '@angular/core';
import {Router} from '@angular/router';
import {CodexNavigation} from '@src/Components/Codex/CodexNavigation';
import {PlannerPanelLinks} from '@src/Components/Planner/PlannerPanelLinks';

/** A name in the planner that opens its codex page in the Codex panel; Ctrl/middle click opens it in a new tab as usual. */
@Directive({
	selector: 'a[codexPanelLink]',
	host: {class: 'codex-panel-link'},
})
export class CodexPanelLinkDirective
{

	@Input({required: true}) public codexPanelLink = '';

	public constructor(
		private readonly navigation: CodexNavigation,
		private readonly panelLinks: PlannerPanelLinks,
		private readonly router: Router,
	)
	{
	}

	@HostBinding('attr.href')
	public get href(): string
	{
		return this.router.serializeUrl(this.navigation.urlTree(this.codexPanelLink));
	}

	@HostListener('click', ['$event'])
	public onClick(event: MouseEvent): boolean
	{
		if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) {
			return true;
		}
		this.panelLinks.openCodex(this.codexPanelLink);
		return false;
	}

}
