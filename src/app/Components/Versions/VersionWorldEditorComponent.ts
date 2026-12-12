import {ChangeDetectionStrategy, Component, Input} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {NumberInputDirective} from '@src/Components/Common/NumberInputDirective';
import {GameIconComponent} from '@src/Components/Common/GameIconComponent';
import {InfoNoteComponent} from '@src/Components/Common/InfoNoteComponent';
import {VersionWorldEditor} from '@src/Components/Versions/VersionWorldEditor';
import {Version} from '@src/Model/API/Schema/Version';
import {RateFormatter} from '@src/Model/RateFormatter';

@Component({
	selector: 'version-world-editor',
	templateUrl: './VersionWorldEditorComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [NumberInputDirective, FormsModule, GameIconComponent, InfoNoteComponent],
	// The theme leaves Bootstrap's table text color dark - force the themed color.
	styles: `
		.table {
			--bs-table-color: var(--bs-body-color);
			--bs-table-bg: transparent;
		}
	`,
})
export class VersionWorldEditorComponent
{

	@Input({required: true}) public base: Version | null = null;

	public constructor(
		public readonly world: VersionWorldEditor,
		public readonly formatter: RateFormatter,
	)
	{
	}

}
