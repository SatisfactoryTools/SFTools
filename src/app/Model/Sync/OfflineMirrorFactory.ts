import {Injectable, Optional} from '@angular/core';
import {DesktopBridge} from '@src/Model/Desktop/DesktopBridge';
import {ConnectivityService} from '@src/Model/Network/ConnectivityService';
import {NotificationService} from '@src/Model/NotificationService';
import {AppStorage} from '@src/Model/Storage/AppStorage';
import {DataBackend} from '@src/Model/Sync/DataBackend';
import {OfflineMerger} from '@src/Model/Sync/OfflineMerger';
import {OfflineMirrorBackend} from '@src/Model/Sync/OfflineMirrorBackend';
import {SyncReporter} from '@src/Model/Sync/SyncReporter';

/** Only the desktop app keeps working on the account's data while offline; the website talks to the API directly. */
@Injectable({providedIn: 'root'})
export class OfflineMirrorFactory
{

	public constructor(
		private readonly storage: AppStorage,
		private readonly connectivity: ConnectivityService,
		private readonly notifications: NotificationService,
		@Optional() private readonly desktop: DesktopBridge | null,
	)
	{
	}

	public wrap<T>(
		api: DataBackend<T>,
		reporter: SyncReporter<T> | null,
		name: string,
		merger: OfflineMerger<T>,
		label: string,
		scopeOf: () => string | null = () => '',
	): DataBackend<T>
	{
		if (this.desktop === null) {
			return api;
		}
		return new OfflineMirrorBackend<T>(api, reporter, this.storage, name, scopeOf, merger, this.connectivity, this.notifications, label);
	}

	/** Like wrap, and on the website it still keeps edits the account has not confirmed yet, so a reload or crash does not lose them. */
	public wrapUnsaved<T>(
		api: DataBackend<T>,
		reporter: SyncReporter<T>,
		name: string,
		merger: OfflineMerger<T>,
		label: string,
		scopeOf: () => string | null = () => '',
	): DataBackend<T>
	{
		if (this.desktop !== null) {
			return this.wrap(api, reporter, name, merger, label, scopeOf);
		}
		return new OfflineMirrorBackend<T>(api, reporter, this.storage, name, scopeOf, merger, this.connectivity, this.notifications, label, true);
	}

}
