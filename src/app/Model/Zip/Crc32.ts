export class Crc32
{

	private static table: Uint32Array | null = null;

	public static of(data: Uint8Array): number
	{
		const table = Crc32.lookup();
		let crc = 0xffffffff;
		for (let i = 0; i < data.length; i++) {
			crc = table[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
		}
		return (crc ^ 0xffffffff) >>> 0;
	}

	private static lookup(): Uint32Array
	{
		if (Crc32.table === null) {
			const table = new Uint32Array(256);
			for (let n = 0; n < 256; n++) {
				let c = n;
				for (let k = 0; k < 8; k++) {
					c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
				}
				table[n] = c >>> 0;
			}
			Crc32.table = table;
		}
		return Crc32.table;
	}

}
