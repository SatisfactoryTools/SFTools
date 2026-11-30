import {Item} from '@src/Model/Data/Entities/Item';
import {Node} from '@src/Model/Planner/Solver/Response/Node';

export abstract class ItemAmountNode extends Node
{

	public constructor(id: string, amount: number, public readonly item: Item)
	{
		super(id, amount);
		this.setupIO();
	}

	public getDisplayName(): string
	{
		return this.item.name;
	}

	public abstract withAmount(id: string, amount: number): ItemAmountNode;

	public toJSON(): object
	{
		return {
			type: this.type,
			id: this.id,
			itemClassName: this.item.className,
			amount: this.amount,
			x: this.x,
			y: this.y,
			...this.serializeFlags(),
		};
	}

}
