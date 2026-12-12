export interface AccountPlansExport
{
	readonly files: string[];
	readonly versionCount: number;
	/** Only the desktop app saves to a known path; a browser download has none. */
	readonly savedPaths: string[];
}
