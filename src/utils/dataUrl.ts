// A base64 data: URL (the .dior's meta.thumbnail) as a Blob, without fetch(): runs in the gallery worker too.
export function dataUrlToBlob(url: unknown): Blob | null {
	if (typeof url !== 'string') return null;
	const m = /^data:([^;,]+)(;base64)?,(.*)$/s.exec(url);
	if (!m || !m[2]) return null;
	try {
		const bin = atob(m[3]);
		const bytes = new Uint8Array(bin.length);
		for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
		return new Blob([bytes], { type: m[1] });
	} catch {
		return null;
	}
}
