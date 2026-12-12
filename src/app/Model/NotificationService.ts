import {Injectable, Signal, WritableSignal, signal} from '@angular/core';
import {NotificationAction} from '@src/Model/NotificationAction';
import {NotificationType} from '@src/Model/NotificationType';

@Injectable({providedIn: 'root'})
export class NotificationService
{

	private readonly messageSignal: WritableSignal<string | null> = signal(null);
	public readonly message: Signal<string | null> = this.messageSignal.asReadonly();

	private readonly typeSignal: WritableSignal<NotificationType> = signal('error');
	public readonly type: Signal<NotificationType> = this.typeSignal.asReadonly();

	private readonly actionSignal: WritableSignal<NotificationAction | null> = signal(null);
	public readonly action: Signal<NotificationAction | null> = this.actionSignal.asReadonly();

	private timer: ReturnType<typeof setTimeout> | null = null;

	public show(message: string, duration = 6000): void
	{
		this.display(message, 'error', duration);
	}

	public showSuccess(message: string, duration = 6000): void
	{
		this.display(message, 'success', duration);
	}

	/** A neutral toast with one button, e.g. "Deleted 'X' [Undo]". */
	public showWithAction(message: string, action: NotificationAction, duration = 10000): void
	{
		this.display(message, 'info', duration, action);
	}

	public runAction(): void
	{
		const action = this.actionSignal();
		this.dismiss();
		action?.run();
	}

	public dismiss(): void
	{
		if (this.timer) clearTimeout(this.timer);
		this.messageSignal.set(null);
		this.actionSignal.set(null);
	}

	private display(message: string, type: NotificationType, duration: number, action: NotificationAction | null = null): void
	{
		if (this.timer) clearTimeout(this.timer);
		this.typeSignal.set(type);
		this.messageSignal.set(message);
		this.actionSignal.set(action);
		this.timer = setTimeout(() => this.dismiss(), duration);
	}

}
