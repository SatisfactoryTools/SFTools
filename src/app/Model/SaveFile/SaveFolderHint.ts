export interface SaveFolderHint
{
	readonly system: 'windows' | 'linux' | 'mac';
	readonly label: string;
	readonly path: string;
	/** How to get the path into the file picker. */
	readonly howTo: string;
}
