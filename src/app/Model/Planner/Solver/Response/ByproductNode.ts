import {ItemAmountNode} from '@src/Model/Planner/Solver/Response/ItemAmountNode';
import {NodeIO} from '@src/Model/Planner/Solver/Response/NodeIO';

export class ByproductNode extends ItemAmountNode
{

	public readonly type = 'byproduct' as const;

	protected setupIO(): void
	{
		this.inputs.push(new NodeIO(this.item, this.amount));
	}

	public withAmount(id: string, amount: number): ByproductNode
	{
		return new ByproductNode(id, amount, this.item);
	}

}
