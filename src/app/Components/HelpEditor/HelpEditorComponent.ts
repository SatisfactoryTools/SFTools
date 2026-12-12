import {Component, ChangeDetectionStrategy, computed, signal} from '@angular/core';
import {DatePipe} from '@angular/common';
import {FormsModule} from '@angular/forms';
import {RouterLink} from '@angular/router';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {faTrash} from '@fortawesome/free-solid-svg-icons';
import {NumberInputDirective} from '@src/Components/Common/NumberInputDirective';
import {AppTooltipDirective} from '@src/Components/Common/AppTooltipDirective';
import {PageFrameComponent} from '@src/Components/Common/PageFrameComponent';
import {CollapsedSectionsService} from '@src/Components/Common/CollapsedSectionsService';
import {CollapsibleSections} from '@src/Components/Common/CollapsibleSections';
import {CollapsibleCardComponent} from '@src/Components/Common/CollapsibleCardComponent';
import {InfoNoteComponent} from '@src/Components/Common/InfoNoteComponent';
import {HelpEditorApiService} from '@src/Model/API/HelpEditorApiService';
import {HelpEditorArticle} from '@src/Model/API/Schema/Help/HelpEditorArticle';
import {HelpEditorCategory} from '@src/Model/API/Schema/Help/HelpEditorCategory';
import {HelpManager} from '@src/Model/Help/HelpManager';
import {HelpTopicCoverage} from '@src/Model/Help/HelpTopicCoverage';
import {NotificationService} from '@src/Model/NotificationService';
import {ConfirmDialogService} from '@src/Components/Common/ConfirmDialogService';
import {ApiErrorMessage} from '@src/Model/ApiErrorMessage';

@Component({
	templateUrl: './HelpEditorComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [NumberInputDirective, 
		DatePipe,
		FormsModule,
		RouterLink,
		FaIconComponent,
		AppTooltipDirective,
		PageFrameComponent,
		CollapsibleCardComponent,
		InfoNoteComponent,
	],
})
export class HelpEditorComponent
{

	public readonly faTrash = faTrash;

	public readonly foldState: CollapsibleSections;
	public newCategoryName = '';
	public newCategorySlug = '';

	private readonly articlesSignal = signal<HelpEditorArticle[]>([]);
	public readonly articles = this.articlesSignal.asReadonly();

	private readonly categoriesSignal = signal<HelpEditorCategory[]>([]);
	public readonly categories = this.categoriesSignal.asReadonly();

	public readonly topicGroups = computed(() => this.coverage.groups(this.articles()));

	public readonly unknownTopics = computed(() => this.coverage.unknown(this.articles()));

	public readonly answeredTopics = computed(() => this.coverage.answered(this.articles()));

	public readonly totalTopics = computed(() => this.coverage.total());

	public constructor(
		private readonly confirmDialog: ConfirmDialogService,
		private readonly api: HelpEditorApiService,
		private readonly coverage: HelpTopicCoverage,
		private readonly help: HelpManager,
		private readonly notifications: NotificationService,
		collapsedSections: CollapsedSectionsService,
	)
	{
		this.foldState = new CollapsibleSections(collapsedSections, 'help-editor', false);
		this.load();
	}

	public categoryName(id: string | null): string
	{
		return this.categories().find(category => category.id === id)?.name ?? 'Other';
	}

	public addCategory(): void
	{
		const name = this.newCategoryName.trim();
		const slug = this.newCategorySlug.trim() || this.slugify(name);
		if (name === '') {
			return;
		}

		this.api.createCategory({slug, name, position: this.categories().length}).subscribe({
			next: () => {
				this.newCategoryName = '';
				this.newCategorySlug = '';
				this.reload();
			},
			error: error => this.fail(error, 'The section could not be created.'),
		});
	}

	public renameCategory(category: HelpEditorCategory, name: string): void
	{
		this.api.updateCategory(category.id, {name}).subscribe({
			next: () => this.reload(),
			error: error => this.fail(error, 'The section could not be renamed.'),
		});
	}

	public moveCategory(category: HelpEditorCategory, position: number): void
	{
		this.api.updateCategory(category.id, {position: Number(position)}).subscribe({
			next: () => this.reload(),
			error: error => this.fail(error, 'The section could not be moved.'),
		});
	}

	public async deleteCategory(category: HelpEditorCategory): Promise<void>
	{
		if (!await this.confirmDialog.ask({message: `Delete the section “${category.name}”? Its articles are kept.`, confirmLabel: 'Delete', danger: true})) {
			return;
		}
		this.api.deleteCategory(category.id).subscribe({
			next: () => this.reload(),
			error: error => this.fail(error, 'The section could not be deleted.'),
		});
	}

	public async deleteArticle(article: HelpEditorArticle): Promise<void>
	{
		if (!await this.confirmDialog.ask({message: `Delete the article “${article.title}”? This cannot be undone.`, confirmLabel: 'Delete', danger: true})) {
			return;
		}
		this.api.deleteArticle(article.id).subscribe({
			next: () => this.reload(),
			error: error => this.fail(error, 'The article could not be deleted.'),
		});
	}

	public republish(): void
	{
		this.api.publish().subscribe({
			next: () => {
				this.help.load();
				this.notifications.showSuccess('The published help files were rebuilt.');
			},
			error: error => this.fail(error, 'The help files could not be rebuilt.'),
		});
	}

	private load(): void
	{
		this.api.listArticles().subscribe({
			next: articles => this.articlesSignal.set(articles),
			error: error => this.fail(error, 'The articles could not be loaded.'),
		});
		this.api.listCategories().subscribe({
			next: categories => this.categoriesSignal.set(categories),
			error: error => this.fail(error, 'The sections could not be loaded.'),
		});
	}

	// Every write rebuilds the snapshot, so the reader's index is stale too.
	private reload(): void
	{
		this.load();
		this.help.load();
	}

	private slugify(name: string): string
	{
		return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
	}

	private fail(error: unknown, fallback: string): void
	{
		this.notifications.show(ApiErrorMessage.of(error, fallback));
	}

}
