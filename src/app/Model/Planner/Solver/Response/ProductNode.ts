import {ItemAmountNode} from '@src/Model/Planner/Solver/Response/ItemAmountNode';
import {NodeIO} from '@src/Model/Planner/Solver/Response/NodeIO';

export class ProductNode extends ItemAmountNode
{

	public readonly type = 'product' as const;

	protected setupIO(): void
	{
		this.inputs.push(new NodeIO(this.item, this.amount));
	}

	public withAmount(id: string, amount: number): ProductNode
	{
		return new ProductNode(id, amount, this.item);
	}

}
