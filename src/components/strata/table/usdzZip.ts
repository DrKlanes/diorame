// A USDZ is a ZIP without compression whose files start at multiples of 64 bytes: the least that writes one.
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc = (d: Uint8Array) => { let c = ~0; for (let i = 0; i < d.length; i++) c = TABLE[(c ^ d[i]) & 255] ^ (c >>> 8); return ~c >>> 0; };

export function usdzOf(files: readonly [name: string, data: Uint8Array][]): Blob {
	const parts: Uint8Array[] = [], central: Uint8Array[] = [], enc = new TextEncoder();
	let at = 0;
	const head = (sig: number, size: number, extra: number, name: Uint8Array, data: Uint8Array, sum: number, isCentral: boolean) => {
		const b = new Uint8Array(size + name.length + extra), v = new DataView(b.buffer), o = isCentral ? 2 : 0;
		v.setUint32(0, sig, true);
		if (isCentral) v.setUint16(4, 20, true);
		v.setUint16(4 + o, 20, true);
		v.setUint16(12 + o, 0x5a21, true);             // a fixed date: the same drawing gives the same file
		v.setUint32(14 + o, sum, true); v.setUint32(18 + o, data.length, true); v.setUint32(22 + o, data.length, true);
		v.setUint16(26 + o, name.length, true); v.setUint16(28 + o, extra, true);
		b.set(name, size);
		if (extra) { v.setUint16(size + name.length, 0x1986, true); v.setUint16(size + name.length + 2, extra - 4, true); }
		return b;
	};
	for (const [n, data] of files) {
		const name = enc.encode(n), sum = crc(data);
		let extra = (64 - ((at + 30 + name.length) % 64)) % 64;
		if (extra && extra < 4) extra += 64;
		const local = head(0x04034b50, 30, extra, name, data, sum, false), c = head(0x02014b50, 46, 0, name, data, sum, true);
		new DataView(c.buffer).setUint32(42, at, true);
		parts.push(local, data); central.push(c);
		at += local.length + data.length;
	}
	const size = central.reduce((s, c) => s + c.length, 0), end = new Uint8Array(22), v = new DataView(end.buffer);
	v.setUint32(0, 0x06054b50, true); v.setUint16(8, files.length, true); v.setUint16(10, files.length, true); v.setUint32(12, size, true); v.setUint32(16, at, true);
	return new Blob([...parts, ...central, end] as BlobPart[], { type: 'model/vnd.usdz+zip' });
}
