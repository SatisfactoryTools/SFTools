import {Injectable} from '@angular/core';
import {
	IconDefinition,
	faArrowUpRightFromSquare,
	faCircleInfo,
	faCircleQuestion,
	faLightbulb,
	faTableColumns,
	faTriangleExclamation,
} from '@fortawesome/free-solid-svg-icons';
import {Marked, TextRenderer} from 'marked';
import {HelpApiService} from '@src/Model/API/HelpApiService';
import {HelpArticleSection} from '@src/Model/API/Schema/Help/HelpArticleSection';
import {HelpLinkResolver} from '@src/Model/Help/HelpLinkResolver';
import {HelpManager} from '@src/Model/Help/HelpManager';
import {HotkeyAction} from '@src/Model/Hotkeys/HotkeyAction';
import {HotkeyService} from '@src/Model/Hotkeys/HotkeyService';

/** Heading ids are generated exactly like the backend MarkdownSections, so the manifest anchors match the rendered ones. */
@Injectable({providedIn: 'root'})
export class HelpMarkdownRenderer
{

	private static readonly CALLOUT_ICONS: Record<string, IconDefinition> = {
		note: faCircleInfo,
		warning: faTriangleExclamation,
		tip: faLightbulb,
	};

	/** Article and panel links would otherwise look identical, though one changes the article and the other moves focus in the planner. */
	private static readonly LINK_ICONS = {
		article: faCircleQuestion,
		panel: faTableColumns,
		external: faArrowUpRightFromSquare,
	} satisfies Record<string, IconDefinition>;

	private static readonly SAFE_PROTOCOLS = ['http:', 'https:', 'mailto:'];

	public constructor(
		private readonly api: HelpApiService,
		private readonly hotkeys: HotkeyService,
		private readonly help: HelpManager,
	)
	{
	}

	public render(markdown: string, links: HelpLinkResolver): string
	{
		const html = this.marked(links).parse(markdown, {async: false});
		// marked has no hook for the opening tag alone; rebuilding its table renderer for two classes would be far more code.
		return html.replace(/<table>/g, '<table class="table table-sm table-dark mb-3">');
	}

	public sections(markdown: string): HelpArticleSection[]
	{
		const sections: HelpArticleSection[] = [];
		const used = new Map<string, number>();
		let inFence = false;

		for (const line of markdown.split(/\r\n|\r|\n/)) {
			if (/^\s*(```|~~~)/.test(line)) {
				inFence = !inFence;
				continue;
			}
			const heading = inFence ? null : /^(#{2,3})\s+(.+?)\s*#*\s*$/.exec(line);
			if (heading === null) {
				continue;
			}

			const title = this.plainText(heading[2]);
			const id = this.uniqueAnchor(title, used);
			if (id !== '') {
				sections.push({id, title, level: heading[1].length});
			}
		}

		return sections;
	}

	/** Mirrored from the backend. */
	public anchor(title: string): string
	{
		return title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
	}

	private marked(links: HelpLinkResolver): Marked
	{
		const renderer = this;
		const usedAnchors = new Map<string, number>();

		return new Marked({gfm: true}, {
			extensions: [
				{
					name: 'callout',
					level: 'block',
					start: (source: string) => source.match(/^:::/m)?.index,
					tokenizer(source: string) {
						const match = /^:::(note|warning|tip)[^\n]*\n([\s\S]*?)\n:::[^\n]*(?:\n|$)/.exec(source);
						if (match === null) {
							return undefined;
						}
						return {
							type: 'callout',
							raw: match[0],
							kind: match[1],
							tokens: this.lexer.blockTokens(match[2].trim() + '\n'),
						};
					},
					renderer(token) {
						return renderer.callout(token['kind'] as string, this.parser.parse(token.tokens ?? []));
					},
				},
			],
			renderer: {
				// Raw HTML is dropped: letting tags through would be the one way to sneak script into a page.
				html: () => '',

				heading({tokens, depth}): string {
					const text = this.parser.parseInline(tokens);
					// The anchor comes from the plain text, so links, code and emphasis inside the heading do not change where it points.
					const anchor = renderer.uniqueAnchor(this.parser.parseInline(tokens, new TextRenderer()), usedAnchors);
					return `<h${depth} id="${renderer.escape(anchor)}">`
						+ renderer.sectionAnchor(anchor, links) + text
						+ `</h${depth}>\n`;
				},

				link({href, title, tokens}): string {
					return renderer.link(href, title ?? null, this.parser.parseInline(tokens), links);
				},

				image({href, title, text}): string {
					return renderer.image(href, title ?? null, text);
				},

				codespan({text}): string {
					return renderer.codespan(text);
				},
			},
		});
	}

	private sectionAnchor(anchor: string, links: HelpLinkResolver): string
	{
		if (anchor === '') {
			return '';
		}
		return `<a class="help-anchor" href="${this.escape(links.sectionHref(anchor))}"`
			+ ` data-help-section="${this.escape(anchor)}" aria-label="Link to this section">#</a>`;
	}

	private callout(kind: string, content: string): string
	{
		const icon = HelpMarkdownRenderer.CALLOUT_ICONS[kind] ?? faCircleInfo;
		return `<div class="help-callout help-callout-${this.escape(kind)}">`
			+ `${this.icon(icon, 'help-callout-icon')}<div class="help-callout-body">${content}</div></div>\n`;
	}

	private link(href: string, title: string | null, text: string, links: HelpLinkResolver): string
	{
		// An author's own title wins; otherwise the tooltip says where the link goes. HelpContentComponent shows it as a Bootstrap tooltip.
		const tooltipAttribute = (fallback: string): string => {
			const tooltip = title !== null && title !== '' ? title : fallback;
			return tooltip === '' ? '' : ` data-help-tooltip="${this.escape(tooltip)}"`;
		};

		const article = /^help:(.+)$/.exec(href);
		if (article !== null) {
			const [slug, anchor = ''] = article[1].split('#');
			return `<a href="${this.escape(links.articleHref(slug, anchor))}" data-help-article="${this.escape(slug)}"`
				+ ` data-help-anchor="${this.escape(anchor)}"${tooltipAttribute(this.articleTooltip(slug, anchor))}>${this.linkIcon('article')}${text}</a>`;
		}

		const panel = /^panel:(.+)$/.exec(href);
		if (panel !== null) {
			const target = links.panelHref(panel[1]);
			// No planner to point at: plain text rather than a link that leads nowhere.
			if (target === '') {
				return text;
			}
			return `<a href="${this.escape(target)}" data-help-panel="${this.escape(panel[1])}"`
				+ `${tooltipAttribute(this.panelTooltip(links.panelLabel(panel[1])))}>${this.linkIcon('panel')}${text}</a>`;
		}

		// "//host" and "/\host" are other sites to a browser, not app routes.
		if (href.startsWith('/') && !href.startsWith('//') && !href.startsWith('/\\')) {
			return `<a href="${this.escape(href)}" data-help-route="${this.escape(href)}"${tooltipAttribute('')}>${text}</a>`;
		}

		if (!this.isSafe(href)) {
			return text;
		}

		return `<a href="${this.escape(href)}" target="_blank" rel="noopener noreferrer"${tooltipAttribute(this.externalTooltip(href))}>${text}${this.linkIcon('external')}</a>`;
	}

	private articleTooltip(slug: string, anchor: string): string
	{
		const summary = this.help.summary(slug);
		if (summary === null) {
			return 'Open a help article';
		}
		const section = anchor === '' ? undefined : summary.sections.find(candidate => candidate.id === anchor);
		return section === undefined
			? `Open help article “${summary.title}”`
			: `Open “${section.title}” in help article “${summary.title}”`;
	}

	/** Without a label the reader is outside the planner, so the link first has to take them there. */
	private panelTooltip(label: string | null): string
	{
		return label === null
			? 'Open the planner and show this panel'
			: `Show the ${label} panel in the planner`;
	}

	private externalTooltip(href: string): string
	{
		const url = new URL(href, document.baseURI);
		return url.protocol === 'mailto:'
			? `Send an email to ${decodeURIComponent(url.pathname)}`
			: `Open ${url.hostname} in a new tab`;
	}

	private image(href: string, title: string | null, alt: string): string
	{
		const source = /^[a-z][a-z0-9+.-]*:/i.test(href) ? href : this.api.assetUrl(href);
		if (!this.isSafe(source)) {
			return this.escape(alt);
		}

		const caption = title !== null && title !== ''
			? `<figcaption>${this.escape(title)}</figcaption>`
			: '';
		// tabindex: a keyboard should be able to open the picture at full size like a click does.
		return `<figure class="help-figure">`
			+ `<img src="${this.escape(source)}" alt="${this.escape(alt)}" loading="lazy" tabindex="0">${caption}</figure>`;
	}

	private codespan(text: string): string
	{
		const hotkey = /^hotkey:(.+)$/.exec(text);
		if (hotkey === null) {
			return `<code>${this.escape(text)}</code>`;
		}

		const label = this.hotkeys.label(hotkey[1] as HotkeyAction);
		return label === ''
			? '<span class="help-hotkey-unset">not set</span>'
			: `<kbd>${this.escape(label)}</kbd>`;
	}

	/** Heading anchors must stay unique within an article, like the backend's. */
	private uniqueAnchor(title: string, used: Map<string, number>): string
	{
		const anchor = this.anchor(title);
		const seen = (used.get(anchor) ?? 0) + 1;
		used.set(anchor, seen);
		return seen > 1 ? `${anchor}-${seen}` : anchor;
	}

	private plainText(title: string): string
	{
		return title
			.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
			.replace(/[*_`]+/g, '')
			.trim();
	}

	private isSafe(href: string): boolean
	{
		try {
			return HelpMarkdownRenderer.SAFE_PROTOCOLS.includes(new URL(href, document.baseURI).protocol);
		} catch {
			return false;
		}
	}

	private escape(text: string): string
	{
		return text
			.replace(/&/g, '&amp;')
			.replace(/</g, '&lt;')
			.replace(/>/g, '&gt;')
			.replace(/"/g, '&quot;');
	}

	private linkIcon(kind: keyof typeof HelpMarkdownRenderer.LINK_ICONS): string
	{
		return this.icon(HelpMarkdownRenderer.LINK_ICONS[kind], `help-link-icon help-link-icon-${kind}`);
	}

	/** A Font Awesome icon as inline SVG - rendered HTML cannot host components. */
	private icon(icon: IconDefinition, className: string): string
	{
		const [width, height, , , path] = icon.icon;
		const paths = Array.isArray(path) ? path : [path];
		return `<svg class="${className}" viewBox="0 0 ${width} ${height}" aria-hidden="true">`
			+ paths.map(definition => `<path d="${this.escape(definition)}"/>`).join('')
			+ '</svg>';
	}

}
