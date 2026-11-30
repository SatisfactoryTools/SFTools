import {Subject, Subscription} from 'rxjs';
import {debounceTime} from 'rxjs/operators';

export class DebouncedApply
{

	private static readonly delayMs = 400;

	private readonly subject = new Subject<void>();

	private readonly subscription: Subscription;

	private isPending = false;

	public constructor(private readonly apply: () => void)
	{
		this.subscription = this.subject
			.pipe(debounceTime(DebouncedApply.delayMs))
			.subscribe(() => this.run());
	}

	public get pending(): boolean
	{
		return this.isPending;
	}

	public schedule(): void
	{
		this.isPending = true;
		this.subject.next();
	}

	public flush(): void
	{
		this.run();
	}

	public destroy(): void
	{
		this.flush();
		this.subscription.unsubscribe();
	}

	private run(): void
	{
		if (!this.isPending) {
			return;
		}
		this.isPending = false;
		this.apply();
	}

}
