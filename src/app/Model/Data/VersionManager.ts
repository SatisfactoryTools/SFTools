import {computed, effect, Injectable, signal, untracked} from '@angular/core';
import {toObservable} from '@angular/core/rxjs-interop';
import {HttpErrorResponse, httpResource} from '@angular/common/http';
import {env} from '@env/env';
import {VersionFile} from '@src/Model/API/Schema/VersionFile';
import {VersionFileCaching} from '@src/Model/API/VersionFileCaching';
import {VersionResponseParser} from '@src/Model/API/VersionResponseParser';
import {forkJoin, of} from 'rxjs';
import {catchError, distinctUntilChanged, filter, skip} from 'rxjs/operators';
import {Version} from '@src/Model/API/Schema/Version';
import {WorldDataPayload} from '@src/Model/API/Schema/World/WorldDataPayload';
import {ServerStatusService} from '@src/Model/API/ServerStatusService';
import {VersionsApiService} from '@src/Model/API/VersionsApiService';
import {AuthService} from '@src/Model/Auth/AuthService';
import {Data} from '@src/Model/Data/Data';
import {Item} from '@src/Model/Data/Entities/Item';
import {DataTransformer} from '@src/Model/Data/DataTransformer';
import {LocalCustomVersionsService} from '@src/Model/Data/LocalCustomVersionsService';
import {ConnectivityService} from '@src/Model/Network/ConnectivityService';

@Injectable({providedIn: 'root'})
export class VersionManager
{

	private versionDataPathSignal = signal<string | null>(null);

	public readonly versionsResource = httpResource<Version[]>(() => `${env.apiUrl}/v1/versions`, {parse: body => this.versionParser.parseVersionList(body)});
	public readonly versionDataResource = httpResource<VersionFile>(() => {
		const path = this.versionDataPathSignal();
		return path ? {url: `${env.apiUrl}/${path}`, cache: VersionFileCaching.mode(path)} : undefined;
	});

	public constructor(
		private readonly versionParser: VersionResponseParser,
		private readonly versionsApi: VersionsApiService,
		private readonly localStore: LocalCustomVersionsService,
		private readonly transformer: DataTransformer,
		private readonly auth: AuthService,
		connectivity: ConnectivityService,
		private readonly serverStatus: ServerStatusService,
	)
	{
		// What failed while offline reloads by itself once the connection is back.
		toObservable(connectivity.online).pipe(skip(1), filter(online => online)).subscribe(() => {
			if (this.versionsResource.error() !== undefined) {
				this.versionsResource.reload();
			}
			if (this.versionDataResource.error() !== undefined) {
				this.versionDataResource.reload();
			}
		});

		// Linked custom versions are per-user, so login/logout must refetch the list.
		toObservable(auth.isAuthenticated).pipe(skip(1), distinctUntilChanged()).subscribe(authenticated => {
			this.createdVersionsSignal.set([]);
			this.localVersionsSignal.set([]);
			if (authenticated) {
				this.adoptLocalVersions();
			} else {
				this.loadLocalVersions();
				this.versionsResource.reload();
			}
		});

		if (!auth.isAuthenticated()) {
			this.loadLocalVersions();
		}

		// Opened during an outage, the version could not be looked up; once the list arrives the page carries on where it is.
		effect(() => {
			const slug = this.activeVersionSlugSignal();
			if (slug === null || this.activeVersionIdSignal() !== null) {
				return;
			}
			if (this.versions().some(v => this.urlSlug(v) === slug)) {
				untracked(() => this.setActiveVersion(slug));
			}
		});

				// A failing fetch usually means the prunable file is gone or the dataPath went stale - re-materialize once per (version, path) and retry.
		effect(() => {
			if (this.versionDataResource.error() === undefined) {
				return;
			}
			const versionId = untracked(this.activeVersionIdSignal);
			const path = untracked(this.versionDataPathSignal);
			if (versionId === null || path === null || this.recoveryAttempts.has(`${versionId}:${path}`)) {
				return;
			}
			this.recoveryAttempts.add(`${versionId}:${path}`);
			this.versionsApi.ensureVersionData(versionId).subscribe({
				next: location => {
					this.dataPathOverridesSignal.update(overrides => new Map(overrides).set(versionId, location.dataPath));
					if (location.dataPath === path) {
						this.versionDataResource.reload();
					} else {
						this.versionDataPathSignal.set(location.dataPath);
					}
				},
				// The version is gone entirely - leave the resource in its error state.
				error: () => undefined,
			});
		});
	}

	private activeVersionSlugSignal = signal<string | null>(null);
	private activeVersionIdSignal = signal<string | null>(null);

	/** Kept separately so a failed list refresh cannot blank activeVersion while the planner keeps running on already-loaded data. */
	private activeVersionResolvedSignal = signal<Version | null>(null);

	/** So a new version is usable before the list refetch arrives; the resource entry wins once it does. */
	private createdVersionsSignal = signal<Version[]>([]);

	private localVersionsSignal = signal<Version[]>([]);

	private localVersionsLoadedSignal = signal(true);

	/** The stored lists keep the path they were fetched with, which goes stale after re-materialization. */
	private dataPathOverridesSignal = signal<ReadonlyMap<string, string>>(new Map());

	/** So a genuinely broken file cannot retry forever. */
	private readonly recoveryAttempts = new Set<string>();

	public versions = computed(() => {
		// value() throws in the error state, which would abort the template trying to explain the failure.
		const fetched = this.versionsResource.hasValue() ? this.versionsResource.value() : null;
		const merged = [...fetched ?? []];
		const ids = new Set(merged.map(v => v.id));
		for (const version of [...this.localVersionsSignal(), ...this.createdVersionsSignal()]) {
			if (!ids.has(version.id)) {
				merged.push(version);
				ids.add(version.id);
			}
		}
		const overrides = this.dataPathOverridesSignal();
		return overrides.size === 0
			? merged
			: merged.map(v => overrides.has(v.id) ? {...v, dataPath: overrides.get(v.id)!} : v);
	});

	public ready = computed(() => !this.versionsResource.isLoading() && this.localVersionsLoadedSignal());

	public activeVersion = computed(() => {
		const slug = this.activeVersionSlugSignal();
		if (slug === null) {
			return null;
		}
		// The list entry carries the freshest dataPath.
		return this.versions().find(v => this.urlSlug(v) === slug) ?? this.activeVersionResolvedSignal();
	});
	public activeVersionData = computed<Data | null>(() => {
		const file = this.versionDataResource.hasValue() ? this.versionDataResource.value() : null;
		return file ? this.transformer.transform(file, this.worldDataOf(this.activeVersion())?.limits ?? null) : null;
	});

	/** A custom version made without its own node counts plays on its base version's world. */
	public worldDataOf(version: Version | null | undefined): WorldDataPayload | null
	{
		if (!version) {
			return null;
		}
		if (version.worldData !== null || !version.custom || version.baseVersion === null) {
			return version.worldData;
		}
		return this.findById(version.baseVersion)?.worldData ?? null;
	}

	public urlSlug(version: Version): string
	{
		return version.slug ?? version.id;
	}

	/** One official version covers every game build whose planner data matched it; null while it covers a single one. */
	public gameVersionRange(version: Version): string | null
	{
		const gameVersions = version.gameVersions ?? [];
		if (gameVersions.length < 2) {
			return null;
		}
		return `${gameVersions[0]}\u00a0–\u00a0${gameVersions[gameVersions.length - 1]}`;
	}

	public findByUrlSlug(slugOrId: string): Version | null
	{
		return this.versions().find(v => this.urlSlug(v) === slugOrId) ?? null;
	}

	public findById(id: string): Version | null
	{
		return this.versions().find(v => v.id === id) ?? null;
	}

	public activeItem(className: string): Item | null
	{
		return this.activeVersionData()?.searchItemByClassName(className) ?? null;
	}

	public activeIcon(className: string): string | null
	{
		return this.activeVersionData()?.iconForClassName(className) ?? null;
	}

	public defaultPublicVersion(ficsmas: boolean): Version | null
	{
		const publics = this.versions().filter(v => !v.custom);
		const flavour = publics.filter(v => v.ficsmas === ficsmas);
		return flavour.find(v => v.official && !v.experimental)
			?? flavour.find(v => !v.experimental)
			?? flavour[0]
			?? publics[0]
			?? null;
	}

	/** True while the version list could not be fetched at all (not even a saved copy). */
	public readonly versionsUnavailable = computed(() => this.versionsResource.error() !== undefined);

	public retry(): void
	{
		this.serverStatus.clearSavedCopy();
		this.versionsResource.reload();
		if (this.versionDataResource.error() !== undefined) {
			this.versionDataResource.reload();
		}
	}

	public setActiveVersion(slugOrId: string): void
	{
		const version = this.findByUrlSlug(slugOrId);
		this.activeVersionSlugSignal.set(slugOrId);
		this.activeVersionIdSignal.set(version?.id ?? null);
		this.activeVersionResolvedSignal.set(version);
		this.versionDataPathSignal.set(version?.dataPath ?? null);
	}

	public clearActiveVersion(): void
	{
		this.activeVersionSlugSignal.set(null);
		this.activeVersionIdSignal.set(null);
		this.activeVersionResolvedSignal.set(null);
		this.versionDataPathSignal.set(null);
	}

	public registerCreatedVersion(version: Version): void
	{
		if (this.auth.isAuthenticated()) {
			this.createdVersionsSignal.update(created => [...created.filter(v => v.id !== version.id), version]);
			this.versionsResource.reload();
			return;
		}
		this.localStore.add(version.id);
		this.localVersionsSignal.update(local => [...local.filter(v => v.id !== version.id), version]);
	}

	public removeCustomVersion(version: Version): void
	{
		this.createdVersionsSignal.update(created => created.filter(v => v.id !== version.id));
		this.localVersionsSignal.update(local => local.filter(v => v.id !== version.id));
		this.localStore.remove(version.id);
		if (this.auth.isAuthenticated()) {
			this.versionsApi.unlinkVersion(version.id).subscribe({
				next: () => this.versionsResource.reload(),
				// Refreshing puts it back if the server never got the call - no message needed.
				error: () => this.versionsResource.reload(),
			});
		}
	}

	private loadLocalVersions(): void
	{
		const ids = this.localStore.list();
		if (ids.length === 0) {
			this.localVersionsLoadedSignal.set(true);
			return;
		}
		this.localVersionsLoadedSignal.set(false);
		forkJoin(ids.map(id => this.versionsApi.getVersion(id).pipe(
			catchError((err: unknown) => {
				if (err instanceof HttpErrorResponse && err.status === 404) {
					this.localStore.remove(id);
				}
				return of(null);
			}),
		))).subscribe(versions => {
			this.localVersionsSignal.set(versions.filter((v): v is Version => v !== null));
			this.localVersionsLoadedSignal.set(true);
		});
	}

	private adoptLocalVersions(): void
	{
		const ids = this.localStore.list().slice(0, 200);
		if (ids.length === 0) {
			this.versionsResource.reload();
			return;
		}
		this.versionsApi.linkVersions(ids).subscribe({
			next: result => {
				[...result.linked, ...result.notFound].forEach(id => this.localStore.remove(id));
				this.versionsResource.reload();
			},
			// Linking is idempotent, so it just retries on the next login.
			error: () => this.versionsResource.reload(),
		});
	}

}
