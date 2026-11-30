import {ItemAmountNode} from '@src/Model/Planner/Solver/Response/ItemAmountNode';
import {NodeIO} from '@src/Model/Planner/Solver/Response/NodeIO';

export class InputNode extends ItemAmountNode
{

	public readonly type = 'input' as const;

	protected setupIO(): void
	{
		this.outputs.push(new NodeIO(this.item, this.amount));
	}

	public withAmount(id: string, amount: number): InputNode
	{
		return new InputNode(id, amount, this.item);
	}

}
