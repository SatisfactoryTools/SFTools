import {Component, ChangeDetectionStrategy} from '@angular/core';
import {DecimalPipe} from '@angular/common';
import {FormsModule} from '@angular/forms';
import {AppTooltipDirective} from '@src/Components/Common/AppTooltipDirective';
import {GraphSettings} from '@src/Model/Settings/GraphSettings';
import {MachineDisplayMode} from '@src/Model/Settings/MachineDisplayMode';
import {NodeColorPreset} from '@src/Model/Settings/NodeColorPreset';
import {NodeColorPresets} from '@src/Model/Settings/NodeColorPresets';
import {NodeColors} from '@src/Model/Settings/NodeColors';
import {NodeFillResolver} from '@src/Model/Settings/NodeFillResolver';
import {RateFormatter} from '@src/Model/RateFormatter';
import {SettingsManager} from '@src/Model/Settings/SettingsManager';
import {SettingResetButtonComponent} from '@src/Components/Settings/SettingResetButtonComponent';
import {SettingsSectionComponent} from '@src/Components/Settings/SettingsSectionComponent';
import {SettingOption} from '@src/Components/Settings/SettingOption';
import {SettingOptions} from '@src/Components/Settings/SettingOptions';
import {faDiagramProject} from '@fortawesome/free-solid-svg-icons';
import {ConfirmDialogService} from '@src/Components/Common/ConfirmDialogService';
import {SettingsFieldRef} from '@src/Components/Settings/SettingsFieldRef';
import {SettingsMoreComponent} from '@src/Components/Settings/SettingsMoreComponent';

@Component({
	selector: 'settings-graph',
	templateUrl: './SettingsGraphComponent.html',
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [AppTooltipDirective, DecimalPipe, FormsModule, SettingResetButtonComponent, SettingsSectionComponent, SettingsMoreComponent],
	styles: [`
		.node-preview {
			display: inline-flex;
			flex-direction: column;
			align-items: center;
			min-width: 200px;
			padding: 8px 24px;
			border-radius: 5px;
			background: #1b2834;
			border: 1.5px solid #4a90d9;
			color: #dde4ef;
		}
		.node-preview .group-line { color: #aabccc; }
		.edge-preview {
			display: block;
			width: 100%;
			height: 38px;
			background: var(--bs-body-bg);
			border: 1px solid #4e5d6c;
		}
		.label-box-preview {
			display: flex;
			align-items: center;
			justify-content: center;
			height: 38px;
			background: var(--bs-body-bg);
			border: 1px solid #4e5d6c;
		}
		.label-box-pill {
			display: inline-flex;
			flex-direction: column;
			align-items: center;
			padding: 0 12px;
			line-height: 1.15;
			font-size: 0.8rem;
			border: 1px solid;
			border-radius: 999px;
			color: #dde4ef;
		}
		.label-box-pill.dark-text { color: #0b1520; }
		.node-preview.dark-text { color: #0b1520; }
		.node-preview.dark-text .group-line { color: #22303f; }
		.node-preview.white-text,
		.node-preview.white-text .group-line { color: #fff; }
		.preset-list {
			display: grid;
			grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
			gap: 0.5rem;
		}
		.preset {
			display: flex;
			flex-direction: column;
			gap: 0.4rem;
			padding: 0.5rem 0.6rem;
			text-align: left;
			color: #dde4ef;
			background: var(--bs-dark);
			border: 1px solid #4e5d6c;
		}
		/* ngx-bootstrap's hover trigger listens to mouseover/mouseout, which fire on every swatch edge and make the tooltip flicker. */
		.preset > * {
			pointer-events: none;
		}
		.preset:hover {
			border-color: var(--bs-primary);
		}
		.preset.active {
			border-color: var(--bs-primary);
			box-shadow: inset 0 0 0 1px var(--bs-primary);
		}
		.preset-swatches {
			display: flex;
			gap: 3px;
		}
		.preset-swatch {
			width: 14px;
			height: 14px;
			border: 1.5px solid;
		}
	`],
})
export class SettingsGraphComponent
{

	public readonly sectionIcon = faDiagramProject;

	public readonly iconToggles: {key: keyof GraphSettings; label: string}[] = [
		{key: 'showEdgeItemIcons', label: 'Item icons on connections'},
		{key: 'showNodeItemIcons', label: 'Item icons on nodes'},
		{key: 'showNodeBuildingIcons', label: 'Building icons on nodes'},
		{key: 'showSubplanItemIcons', label: 'Input/output icons on subplans'},
		{key: 'showSloopCornerIcon', label: 'Sloop icon in node corner'},
	];

	public readonly nodeColorFields: readonly SettingsFieldRef[] = [
		{category: 'graph', field: 'nodeFillAmount'},
		{category: 'graph', field: 'nodeAccentColors'},
	];

	public readonly connectionStyleFields: readonly SettingsFieldRef[] = [
		{category: 'graph', field: 'edgeLabelBoxBorder'},
		{category: 'graph', field: 'edgeLabelBoxFill'},
		{category: 'graph', field: 'edgeColor'},
		{category: 'graph', field: 'edgeWidth'},
		{category: 'graph', field: 'edgeArrowSize'},
	];

	public readonly nodeTypes: {key: keyof NodeColors; label: string}[] = [
		{key: 'recipe', label: 'Recipe'},
		{key: 'generator', label: 'Generator'},
		{key: 'augmenter', label: 'Alien power augmenter'},
		{key: 'sink', label: 'Sink'},
		{key: 'mine', label: 'Resource'},
		{key: 'input', label: 'Input'},
		{key: 'product', label: 'Product'},
		{key: 'byproduct', label: 'Byproduct'},
		{key: 'subplan', label: 'Subplan'},
	];

	public readonly machineDisplayOptions: SettingOption<MachineDisplayMode>[] = [
		{
			value: 'total-and-groups',
			label: 'Machine total and groups',
			description: 'The number of machines to build, then one line for each machine group.',
		},
		{
			value: 'decimal',
			label: 'Decimal machine count',
			description: 'One line with the exact machine count as a decimal number. Machine groups are not shown.',
		},
		{
			value: 'percent',
			label: 'Total clock percentage',
			description: 'One line with the total clock speed needed. 375% means 3.75 machines at 100%. Machine groups are not shown.',
		},
		{
			value: 'groups-only',
			label: 'Machine groups only',
			description: 'The machine name, then one line for each machine group. No total.',
		},
	];

	public readonly scaleOptions: {value: number; label: string}[] = [
		{value: 0.75, label: '75%'},
		{value: 1, label: '100% (default)'},
		{value: 1.25, label: '125%'},
		{value: 1.5, label: '150%'},
		{value: 1.75, label: '175%'},
		{value: 2, label: '200%'},
	];

	public readonly edgeWidthOptions: {value: number; label: string}[] = [
		{value: 1, label: 'Thin'},
		{value: 1.5, label: 'Normal (default)'},
		{value: 2, label: 'Medium'},
		{value: 3, label: 'Thick'},
		{value: 4, label: 'Extra thick'},
	];

	public readonly edgeArrowSizeOptions: {value: number; label: string}[] = [
		{value: 6, label: 'Small'},
		{value: 8, label: 'Medium'},
		{value: 10, label: 'Normal (default)'},
		{value: 13, label: 'Large'},
		{value: 16, label: 'Extra large'},
	];

	public constructor(
		private readonly confirmDialog: ConfirmDialogService,
		private readonly settings: SettingsManager,
		private readonly rateFormatter: RateFormatter,
	)
	{
	}

	public get graph(): GraphSettings
	{
		return this.settings.graph();
	}

	public setNodeScale(value: string | number): void
	{
		this.settings.updateGraph({nodeScale: Number(value)});
	}

	public setEdgeScale(value: string | number): void
	{
		this.settings.updateGraph({edgeScale: Number(value)});
	}

	public get labelBoxBorder(): string
	{
		return this.graph.edgeLabelBoxBorder ?? this.graph.edgeColor;
	}

	public get labelBoxDarkText(): boolean
	{
		return NodeFillResolver.needsDarkText(this.graph.edgeLabelBoxFill);
	}

	public setLabelBoxBorder(value: string): void
	{
		// The picker shows the connection colour while unset; echoing it back would stop the outline following that colour.
		if (this.graph.edgeLabelBoxBorder === null && value.toLowerCase() === this.graph.edgeColor.toLowerCase()) {
			return;
		}
		this.settings.updateGraph({edgeLabelBoxBorder: value});
	}

	public setEdgeWidth(value: string | number): void
	{
		this.settings.updateGraph({edgeWidth: Number(value)});
	}

	public setEdgeArrowSize(value: string | number): void
	{
		this.settings.updateGraph({edgeArrowSize: Number(value)});
	}

	/** The same shape x6 draws for its classic marker: a notched arrowhead ending at the line's end. */
	public get edgeArrowPath(): string
	{
		const size = this.graph.edgeArrowSize;
		const tip = 192;
		const back = tip - size;
		return `M ${tip} 19 L ${back} ${19 - size / 2} L ${back + size / 4} 19 L ${back} ${19 + size / 2} Z`;
	}

	public get machineDisplayDescription(): string
	{
		return SettingOptions.describe(this.machineDisplayOptions, this.graph.machineDisplay);
	}

	public get previewBoldLine(): string
	{
		switch (this.graph.machineDisplay) {
			case 'decimal':
				return `${this.rateFormatter.machineCount(3.85)}× Constructor @ ${this.rateFormatter.clock(150)}%`;
			case 'percent':
				return `${this.rateFormatter.clock(577.5)}% Constructor`;
			case 'groups-only':
				return 'Constructor';
			default:
				return '4× Constructor';
		}
	}

	public get previewGroupLines(): string[]
	{
		if (this.graph.machineDisplay === 'decimal' || this.graph.machineDisplay === 'percent') {
			return [];
		}
		return [`3 @ ${this.rateFormatter.clock(150)}%`, `1 @ ${this.rateFormatter.clock(127.5)}%`];
	}

	public toggle(key: keyof GraphSettings): boolean
	{
		return this.graph[key] as boolean;
	}

	public set<K extends keyof GraphSettings>(key: K, value: GraphSettings[K]): void
	{
		const patch: Partial<GraphSettings> = {};
		patch[key] = value;
		this.settings.updateGraph(patch);
	}

	public readonly presets: readonly NodeColorPreset[] = NodeColorPresets.ALL;

	public swatchFill(preset: NodeColorPreset, key: keyof NodeColors): string
	{
		return NodeFillResolver.fill(preset.colors[key], preset.fillStrength);
	}

	public isActivePreset(preset: NodeColorPreset): boolean
	{
		return this.nodeTypes.every(type => this.graph.nodeAccentColors[type.key].toLowerCase() === preset.colors[type.key].toLowerCase())
			&& this.graph.nodeFillAmount === preset.fillStrength;
	}

	public async applyPreset(preset: NodeColorPreset): Promise<void>
	{
		// Only colours of the user's own would be lost; switching between presets needs no question.
		const ownColours = !this.presets.some(candidate => this.isActivePreset(candidate));
		if (ownColours && !await this.confirmDialog.ask({message: `Replace your node colours with the "${preset.label}" colours?`, confirmLabel: 'Replace'})) {
			return;
		}
		this.settings.updateGraph({nodeAccentColors: {...preset.colors}, nodeFillAmount: preset.fillStrength});
	}

	public setNodeFillStrength(value: number | string): void
	{
		const strength = Number(value);
		if (!Number.isNaN(strength)) {
			this.settings.updateGraph({nodeFillAmount: Math.min(1, Math.max(0.1, strength))});
		}
	}

	public get previewFill(): string
	{
		return NodeFillResolver.fill(this.graph.nodeAccentColors.recipe, this.graph.nodeFillAmount);
	}

	public get previewDarkText(): boolean
	{
		return NodeFillResolver.needsDarkText(this.previewFill);
	}

	public get previewWhiteText(): boolean
	{
		return NodeFillResolver.needsWhiteText(this.previewFill);
	}

	public setNodeColor(key: keyof NodeColors, color: string): void
	{
		this.settings.updateGraph({nodeAccentColors: {...this.graph.nodeAccentColors, [key]: color}});
	}

}
