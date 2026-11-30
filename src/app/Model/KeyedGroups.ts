export class KeyedGroups
{

	public static group<T>(items: Iterable<T>, key: (item: T) => string | null): Map<string, T[]>
	{
		const groups = new Map<string, T[]>();
		for (const item of items) {
			const groupKey = key(item);
			if (groupKey === null) {
				continue;
			}
			const group = groups.get(groupKey);
			if (group) {
				group.push(item);
			} else {
				groups.set(groupKey, [item]);
			}
		}
		return groups;
	}

}
