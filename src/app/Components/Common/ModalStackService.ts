import {Injectable, Signal, computed, signal} from '@angular/core';

@Injectable({providedIn: 'root'})
export class ModalStackService
{

	private readonly stackSignal = signal<readonly object[]>([]);
	public readonly anyOpen: Signal<boolean> = computed(() => this.stackSignal().length > 0);

	public push(modal: object): void
	{
		this.stackSignal.update(stack => [...stack, modal]);
	}

	public remove(modal: object): void
	{
		this.stackSignal.update(stack => stack.filter(entry => entry !== modal));
	}

	public isTop(modal: object): boolean
	{
		const stack = this.stackSignal();
		return stack.length > 0 && stack[stack.length - 1] === modal;
	}

}
