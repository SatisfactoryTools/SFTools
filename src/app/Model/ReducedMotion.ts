/** The system "reduce motion" setting, for motion started from code (CSS uses the media query itself). */
export class ReducedMotion
{

	public static scrollBehavior(): ScrollBehavior
	{
		return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
	}

}
