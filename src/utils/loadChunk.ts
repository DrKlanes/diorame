// An import() that can be tried again. When import() fails, Chrome keeps the failure for that address: asked again with the
// network back, it answers with the same error and does not even look (measured in Chrome 153: 404 and a cut connection).
// So the file, and the files it imports, are fetched first, and import() runs only once they have arrived: it then finds
// them in the browser's cache or in the service worker's, and nothing is downloaded twice.

/** `gone`: asking again is no use, the server no longer has the file (a newer version replaced it). If not, there was no answer. */
export class ChunkError extends Error {
	constructor(readonly gone: boolean, readonly cause?: unknown) {
		super(gone ? 'chunk gone' : 'chunk out of reach');
		this.name = 'ChunkError';
	}
}

// As the build writes them: import("./FXPanel-x.js") inside the loader, from"./react-x.js" at the top of a file.
const ASKED = /import\(\s*["'`](\.\/[^"'`]+\.js)["'`]\s*\)/;
const IMPORTED = /\b(?:from|import)\s*["'`](\.\/[^"'`]+\.js)["'`]/g;
let arrived: Set<string> | null = null;
/** What the page started with is here already: this file, and what index.html loads beside it. */
const here = () => (arrived ??= new Set([import.meta.url, ...[...document.querySelectorAll<HTMLLinkElement>('link[rel="modulepreload"]')].map(l => l.href)]));

async function fetchWithImports(url: string, seen: Set<string>): Promise<void> {
	if (seen.has(url) || here().has(url)) return;
	seen.add(url);
	let code: string;
	try {
		const answer = await fetch(url);
		if (answer.status === 404) throw new ChunkError(true);
		if (!answer.ok) throw new ChunkError(false, answer.status);
		code = await answer.text();
	} catch (e) {
		throw e instanceof ChunkError ? e : new ChunkError(false, e);
	}
	await Promise.all([...code.matchAll(IMPORTED)].map(m => fetchWithImports(new URL(m[1], url).href, seen)));
	here().add(url);
}

/** `load` is written as `() => import('./x')`, with or without a `.then` after it: the file's name is read from its text. */
export async function loadChunk<T>(load: () => Promise<T>): Promise<T> {
	const file = import.meta.env.PROD ? ASKED.exec(String(load))?.[1] : undefined;
	if (file) await fetchWithImports(new URL(file, import.meta.url).href, new Set());
	try {
		return await load();
	} catch (e) {
		console.error('A piece of the app did not load', e);
		throw new ChunkError(true, e);
	}
}
