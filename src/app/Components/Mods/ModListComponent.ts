import {Component, ChangeDetectionStrategy} from '@angular/core';
import {DatePipe} from '@angular/common';
import {FormsModule} from '@angular/forms';
import {Router, RouterLink} from '@angular/router';
import {ModsApiService} from '@src/Model/API/ModsApiService';
import {Mod} from '@src/Model/API/Schema/Mods/Mod';
import {PageFrameComponent} from '@src/Components/Common/PageFrameComponent';
import {HelpButtonComponent} from '@src/Components/Help/HelpButtonComponent';
import {InfoNoteComponent} from '@src/Components/Common/InfoNoteComponent';
import {ApiErrorMessage} from '@src/Model/ApiErrorMessage';
import {Plural} from '@src/Model/Plural';

@Component({
	templateUrl: './ModListComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [DatePipe, FormsModule, RouterLink, PageFrameComponent, HelpButtonComponent, InfoNoteComponent],
})
export class ModListComponent
{


	public mods: Mod[] = [];
	public loading = true;
	public loadError: string | null = null;

	public newName = '';
	public creating = false;
	public createError: string | null = null;

	public constructor(
		private readonly modsApi: ModsApiService,
		private readonly router: Router,
	)
	{
		this.modsApi.listMods().subscribe({
			next: mods => {
				this.mods = mods;
				this.loading = false;
			},
			error: () => {
				this.loadError = 'Could not load mods.';
				this.loading = false;
			},
		});
	}

	public versionCountLabel(mod: Mod): string
	{
		return Plural.count(mod.versions.length, 'version');
	}

	public get ownMods(): Mod[]
	{
		return this.mods.filter(mod => mod.owned);
	}

	public get publicMods(): Mod[]
	{
		return this.mods.filter(mod => !mod.owned);
	}

	public create(): void
	{
		const name = this.newName.trim();
		if (name === '' || this.creating) {
			this.createError = name === '' ? 'Enter a mod name first.' : null;
			return;
		}
		this.creating = true;
		this.createError = null;
		this.modsApi.createMod(name).subscribe({
			next: mod => void this.router.navigate(['/mods', mod.id]),
			error: (err: unknown) => {
				this.creating = false;
				this.createError = ApiErrorMessage.of(err, 'Could not create the mod.');
			},
		});
	}

}
