import {Injectable} from '@angular/core';
import {catchError, map, Observable, of} from 'rxjs';
import {Data} from '@src/Model/Data/Data';
import {Item} from '@src/Model/Data/Entities/Item';
import {VersionManager} from '@src/Model/Data/VersionManager';
import {RateFormatter} from '@src/Model/RateFormatter';
import {ProductionSolverService} from '@src/Model/Planner/ProductionSolverService';
import {ExtraPowerResolver} from '@src/Model/Planner/ExtraPowerResolver';
import {CalculationFailure} from '@src/Model/Planner/Failure/CalculationFailure';
import {CalculationProblem} from '@src/Model/Planner/Failure/CalculationProblem';
import {Plan} from '@src/Model/Planner/Plan';
import {ResourcePoolService} from '@src/Model/Planner/Pool/ResourcePoolService';
import {SubplanSharingService} from '@src/Model/Planner/Pool/SubplanSharingService';
import {SettingsGroups} from '@src/Model/Planner/SettingsGroups';
import {SpecialClasses} from '@src/Model/Planner/SpecialClasses';
import {MineNode} from '@src/Model/Planner/Solver/Response/MineNode';
import {FuelByproductDiagnoser} from '@src/Model/Planner/Solver/FuelByproductDiagnoser';
import {ProducibleItemsResolver} from '@src/Model/Planner/Solver/ProducibleItemsResolver';
import {Node} from '@src/Model/Planner/Solver/Response/Node';
import {SolverRequestBuilder} from '@src/Model/Planner/Solver/SolverRequestBuilder';

@Injectable({providedIn: 'root'})
export class SolveFailureDiagnoser
{

	public static readonly GENERIC: CalculationFailure = {
		message: "This can't be made with the turned-on recipes, the resource limits and the locked nodes.",
		problems: [],
		tabs: ['recipes', 'resources'],
	};

	// Solver noise: a resource used up to its limit must not count as short.
	private static readonly TOLERANCE = 1e-3;

	public constructor(
		private readonly versionManager: VersionManager,
		private readonly requests: SolverRequestBuilder,
		private readonly extraPower: ExtraPowerResolver,
		private readonly pool: ResourcePoolService,
		private readonly rateFormatter: RateFormatter,
		private readonly producible: ProducibleItemsResolver,
		private readonly fuelByproducts: FuelByproductDiagnoser,
		private readonly sharing: SubplanSharingService,
	)
	{
	}

	/** Problems found without calculating: they fail at once instead of after the whole calculation. */
	public precheck(plan: Plan, lockedNodes: Node[]): CalculationFailure | null
	{
		const data = this.versionManager.activeVersionData();
		return data === null ? null : this.settingsReason(plan, data, lockedNodes);
	}

	/** Takes the solver as an argument: injecting it would be circular, since it delegates its own diagnosis here. */
	public diagnose(plan: Plan, lockedNodes: Node[], solver: ProductionSolverService): Observable<CalculationFailure>
	{
		const generic = SolveFailureDiagnoser.GENERIC;
		const data = this.versionManager.activeVersionData();
		if (data === null) {
			return of(generic);
		}

		const reason = this.settingsReason(plan, data, lockedNodes);
		if (reason !== null) {
			return of(reason);
		}

		// Dropping the limits from a maximise plan makes it unbounded rather
		// than solvable, so the attribution re-solve only applies to fixed rates.
		const sharesParent = this.sharing.sharesResources(plan);
		const constrained = Object.keys(plan.settings.resourceLimits ?? {}).length > 0 || (plan.settings.disabledResources?.length ?? 0) > 0
			|| this.pool.status(plan) !== null || sharesParent;
		if (constrained && this.requests.maximiseTarget(plan, data) === null) {
			const limits = this.pool.effectiveLimits(plan);
			// A subplan sharing its parent's resources takes its limits from the parent, so it must stop sharing to calculate without them.
			const unlimited: Plan = {...plan, settings: {
				...plan.settings,
				resourceLimits: undefined,
				disabledResources: undefined,
				parentGroups: SettingsGroups.parentGroupsOf(plan).filter(group => group !== 'resources'),
			}};
			const parentName = sharesParent ? this.sharing.parentOf(plan)?.name ?? 'the parent plan' : null;
			const poolFolder = this.pool.status(plan) === null ? null : this.planFolderName(plan);
			return solver.solve(unlimited, lockedNodes).pipe(
				map((result): CalculationFailure => {
					if (result.status !== 'Optimal') {
						return generic;
					}
					if (poolFolder !== null) {
						return {
							message: `Not enough shared raw resources are left in folder ${poolFolder}. Raise the folder limits or make the other plans smaller.`,
							problems: [],
							tabs: [],
						};
					}
					const problems = this.shortfalls(plan, data, limits, result.nodes, parentName);
					return {
						message: problems.length > 0 ? '' : parentName !== null
							? `The raw resources left over from ${parentName} are not enough, or a needed resource is off.`
							: 'The raw resource limits are too low, or a needed resource is off.',
						problems,
						tabs: ['resources'],
					};
				}),
				// The re-solve is only a hint: a timeout (somersloop MIPs can run for an hour) must not surface as an error.
				catchError(() => of(generic)),
			);
		}

		return of(generic);
	}

	/** What the calculation without limits used, against the limits the plan has. */
	private shortfalls(plan: Plan, data: Data, limits: Record<string, number>, nodes: Node[], parentName: string | null): CalculationProblem[]
	{
		const used = new Map<string, {item: Item; amount: number}>();
		nodes.filter((node): node is MineNode => node instanceof MineNode).forEach(node => {
			const entry = used.get(node.item.className) ?? {item: node.item, amount: 0};
			entry.amount += node.amount;
			used.set(node.item.className, entry);
		});
		const disabled = new Set(plan.settings.disabledResources ?? []);
		const problems: CalculationProblem[] = [];
		used.forEach(({item, amount}, className) => {
			if (amount <= SolveFailureDiagnoser.TOLERANCE) {
				return;
			}
			const needed = this.rateFormatter.rate(amount, item);
			if (disabled.has(className)) {
				problems.push({kind: 'resource-off', itemClassName: className, needed: amount,
					text: `${item.name} is turned off, but the plan needs ${needed}.`});
				return;
			}
			const limit = limits[className];
			if (limit !== undefined && amount > limit + SolveFailureDiagnoser.TOLERANCE) {
				const available = this.rateFormatter.rate(limit, item);
				problems.push({kind: 'resource-short', itemClassName: className, needed: amount, limit,
					text: parentName !== null
						? `Not enough ${item.name}: needs ${needed}, ${parentName} leaves ${available} for this subplan.`
						: `Not enough ${item.name}: needs ${needed}, your limit is ${available}.`});
			}
		});
		return problems;
	}

	private settingsReason(plan: Plan, data: Data, lockedNodes: Node[]): CalculationFailure | null
	{
		const unproducible = this.findUnproducibleRequests(plan, data, lockedNodes);
		if (unproducible.length > 0) {
			const problems = unproducible
				.map(item => this.fuelByproducts.problemFor(plan, data, lockedNodes, item))
				.filter((problem): problem is CalculationProblem => problem !== null);
			if (problems.length === unproducible.length) {
				return {message: '', problems, tabs: ['power', 'input']};
			}
			const names = unproducible.map(item => item.name);
			const list = names.length === 1 ? names[0] : names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];
			return {
				message: `${list} can't be made with the turned-on recipes and raw resources.`,
				problems,
				tabs: ['recipes', 'machines', 'resources'],
			};
		}

		const extra = this.extraPower.resolve(plan.settings);
		if ((this.requests.powerDemand(plan) > 0 || (plan.settings.producePowerForFactory ?? false))
			&& this.requests.enabledGenerators(plan, data).length === 0
			&& this.requests.maximiseTarget(plan, data)?.category !== 'power') {
			const why = this.requests.powerDemand(plan) > 0 ? 'Power is in the request' : 'The factory makes its own power';
			return {
				message: '',
				problems: [{
					kind: 'fuels',
					text: `${why}, but no generator fuel is turned on`
						+ (extra.isActive ? ', and the geothermal generators and augmenters do not make enough.' : '.'),
				}],
				tabs: ['power'],
			};
		}

		if (extra.matrixDemand > 0
			&& !this.producible.resolve(plan, data, lockedNodes).has(SpecialClasses.AlienPowerMatrixItem)) {
			const matrix = data.searchItemByClassName(SpecialClasses.AlienPowerMatrixItem)?.name ?? 'Alien Power Matrix';
			return {
				message: `The boosted alien power augmenters need ${extra.matrixDemand}/min of ${matrix}, `
					+ "which can't be made with the turned-on recipes and raw resources. "
					+ 'Or switch the augmenters back to the normal mode.',
				problems: [],
				tabs: ['recipes', 'machines', 'resources', 'power'],
			};
		}

		if (this.requests.sinkPointsDemand(plan) > 0 && this.requests.sinkableItems(plan, data).length === 0) {
			return {
				message: '',
				problems: [{kind: 'sink', text: 'Sink points are in the request, but no item may go into the sink.'}],
				tabs: ['sink'],
			};
		}

		const maximise = this.requests.maximiseTarget(plan, data);
		if (maximise !== null && this.unlimited(plan, data)) {
			return {
				message: '',
				problems: [{kind: 'maximise-limits', text: 'To make as much as possible, the plan needs limits on raw resources or inputs. Without them there is no largest amount.'}],
				tabs: ['resources', 'input'],
			};
		}
		return null;
	}

	/** No raw resource (water aside: its extractors need no node) and no input has a finite amount. */
	private unlimited(plan: Plan, data: Data): boolean
	{
		const limits = this.pool.effectiveLimits(plan);
		const disabled = new Set(plan.settings.disabledResources ?? []);
		const anyLimit = data.resources.some(className => className !== SpecialClasses.WaterItem
			&& (disabled.has(className) || limits[className] !== undefined));
		const anyInput = plan.inputs.some(input => input.itemClassName !== '' && input.amount > 0);
		return !anyLimit && !anyInput;
	}

	private planFolderName(plan: Plan): string
	{
		const folder = this.pool.poolFolderName(plan);
		return folder === null ? 'the folder' : `"${folder}"`;
	}

	private findUnproducibleRequests(plan: Plan, data: Data, lockedNodes: Node[]): Item[]
	{
		const producible = this.producible.resolve(plan, data, lockedNodes);

		return plan.requests
			.filter(request => request.itemClassName !== ''
				&& request.itemClassName !== SpecialClasses.PowerTarget
				&& request.itemClassName !== SpecialClasses.SinkPointsTarget)
			.filter(request => !producible.has(request.itemClassName))
			.map(request => data.searchItemByClassName(request.itemClassName))
			.filter((item): item is Item => item !== undefined);
	}

}
