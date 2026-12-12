import {Crc32} from '@src/Model/Zip/Crc32';
import {ZipEntry} from '@src/Model/Zip/ZipEntry';

/** Stored (uncompressed) entries only: the files going in are compressed already. */
export class ZipWriter
{

	private static readonly utf8Flag = 0x0800;
	private static readonly fileMode = (0o100644 << 16) >>> 0;

	public static write(entries: ZipEntry[], date: Date = new Date()): Blob
	{
		const encoder = new TextEncoder();
		const time = ZipWriter.dosTime(date);
		const day = ZipWriter.dosDate(date);
		const parts: Uint8Array[] = [];
		const central: Uint8Array[] = [];
		let offset = 0;
		for (const entry of entries) {
			const name = encoder.encode(entry.name);
			const crc = Crc32.of(entry.data);
			const size = entry.data.length;

			const local = new DataView(new ArrayBuffer(30));
			local.setUint32(0, 0x04034b50, true);
			local.setUint16(4, 20, true);
			local.setUint16(6, ZipWriter.utf8Flag, true);
			local.setUint16(8, 0, true);
			local.setUint16(10, time, true);
			local.setUint16(12, day, true);
			local.setUint32(14, crc, true);
			local.setUint32(18, size, true);
			local.setUint32(22, size, true);
			local.setUint16(26, name.length, true);
			local.setUint16(28, 0, true);
			parts.push(new Uint8Array(local.buffer), name, entry.data);

			const header = new DataView(new ArrayBuffer(46));
			header.setUint32(0, 0x02014b50, true);
			// "Made by Unix": with a DOS origin some unzip builds read names as a DOS code page and ignore the UTF-8 flag.
			header.setUint16(4, (3 << 8) | 20, true);
			header.setUint16(6, 20, true);
			header.setUint16(8, ZipWriter.utf8Flag, true);
			header.setUint16(10, 0, true);
			header.setUint16(12, time, true);
			header.setUint16(14, day, true);
			header.setUint32(16, crc, true);
			header.setUint32(20, size, true);
			header.setUint32(24, size, true);
			header.setUint16(28, name.length, true);
			header.setUint32(38, ZipWriter.fileMode, true);
			header.setUint32(42, offset, true);
			central.push(new Uint8Array(header.buffer), name);

			offset += 30 + name.length + size;
		}
		const centralSize = central.reduce((sum, part) => sum + part.length, 0);
		const end = new DataView(new ArrayBuffer(22));
		end.setUint32(0, 0x06054b50, true);
		end.setUint16(8, entries.length, true);
		end.setUint16(10, entries.length, true);
		end.setUint32(12, centralSize, true);
		end.setUint32(16, offset, true);
		return new Blob([...parts, ...central, new Uint8Array(end.buffer)] as BlobPart[], {type: 'application/zip'});
	}

	private static dosTime(date: Date): number
	{
		return (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2);
	}

	private static dosDate(date: Date): number
	{
		return ((Math.max(date.getFullYear(), 1980) - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
	}

}
