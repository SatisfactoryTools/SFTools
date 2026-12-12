import {Component, ChangeDetectionStrategy, Signal, computed, signal} from '@angular/core';
import {Router, RouterLink} from '@angular/router';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {faTriangleExclamation, faXmark} from '@fortawesome/free-solid-svg-icons';
import {AuthService} from '@src/Model/Auth/AuthService';
import {AppStorage} from '@src/Model/Storage/AppStorage';
import {StorageProblem} from '@src/Model/Storage/StorageProblem';

/** Only for signed-out use: signed in, plans live in the account and the browser storage is not where they are kept. */
@Component({
	selector: 'storage-warning',
	templateUrl: './StorageWarningComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [FaIconComponent, RouterLink],
})
export class StorageWarningComponent
{

	public readonly faTriangleExclamation = faTriangleExclamation;
	public readonly faXmark = faXmark;

	private readonly dismissedSignal = signal<StorageProblem | null>(null);

	public readonly problem: Signal<StorageProblem | null> = computed(() => {
		const problem = this.storage.problem();
		if (problem === null || this.auth.isAuthenticated() || this.dismissedSignal() === problem) {
			return null;
		}
		return problem;
	});

	public constructor(
		private readonly storage: AppStorage,
		private readonly auth: AuthService,
		private readonly router: Router,
	)
	{
	}

	public get signInQuery(): {returnUrl: string}
	{
		return {returnUrl: this.router.url};
	}

	public dismiss(): void
	{
		this.dismissedSignal.set(this.storage.problem());
	}

}
