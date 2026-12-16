// Thumbnails go into IndexedDB as bytes, never as Blob (v3.31.42). Safari stores a Blob in IndexedDB as a file of its own
// and hands back Blobs that point at those files; when a record holding Blobs is written again — and «Recientes» rewrites
// its whole list on every open and save — WebKit mixes those files up: on the iPad every recent showed the thumbnail of the
// drawing opened last (WebKit bugs 240216 and 282093, still open). An ArrayBuffer is stored inline in the record, so there
// is no file to mix up. In memory the app keeps using Blobs, built here from the bytes (memory-backed, not file-backed).

export type StoredImage = { bytes: ArrayBuffer; type: string };

export const isStoredImage = (v: unknown): v is StoredImage =>
	!!v && typeof v === 'object' && (v as StoredImage).bytes instanceof ArrayBuffer && typeof (v as StoredImage).type === 'string';

export async function toStoredImage(blob: Blob): Promise<StoredImage> {
	return { bytes: await blob.arrayBuffer(), type: blob.type };
}

/** What IndexedDB gave back, as a Blob held in memory. A Blob stored by an older version is copied out of its file once
 *  (null if it can no longer be read). Anything else: null. */
export async function readStoredImage(v: unknown): Promise<Blob | null> {
	if (isStoredImage(v)) return new Blob([v.bytes], { type: v.type });
	if (typeof Blob !== 'undefined' && v instanceof Blob) {
		try { return new Blob([await v.arrayBuffer()], { type: v.type }); } catch { return null; }
	}
	return null;
}
