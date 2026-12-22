// The iPad app's self-test, page side (docs/ipad-app.md). Only the build of mode `ios-test` carries it
// (vite.ios.config.ts); the web and the app that is archived never do.
// This file: the talk with the Mac through the app's DioSelfTest plugin (ios/App/App/DioSelfTestPlugin.swift), which
// writes plain files into Documents/selftest. tools/ios/selftest-run.sh reads them: results.json, log.txt, the
// requests for a screenshot (shot-<name>.request → shot-<name>.done) and for a restart (relaunch.request).
import { registerPlugin } from '@capacitor/core';

export type Info = { enabled: boolean; run: number; system: string; model: string; device: string; width: number; height: number };
type Native = {
	info(): Promise<Info>;
	write(o: { name: string; text: string }): Promise<void>;
	append(o: { name: string; text: string; base64?: boolean }): Promise<void>;
	read(o: { name: string }): Promise<{ exists: boolean; text?: string }>;
	exists(o: { name: string }): Promise<{ exists: boolean }>;
	rotate(o: { to: 'landscape' | 'portrait' }): Promise<{ width: number; height: number; refused?: string }>;
	sandbox(o: { fresh: boolean }): Promise<{ bookmark: string; name: string }>;
	openFile(o: { name: string }): Promise<{ taken: boolean }>;
	dismiss(): Promise<{ shown: string }>;
	pencilTap(o: { action: 'eraser' | 'previous' }): Promise<void>;
	thumbnail(o: { name: string }): Promise<{ read: string; system: string; error: string }>;
};
const native = registerPlugin<Native>('DioSelfTest');

/** true: passed · 'warn': did not pass, and that does not fail the run (said in `detail`) · false: failed. */
export type Step = { id: string; run: number; ok: boolean | 'warn'; ms: number; detail?: string };
export type Results = { finished: boolean; startedAt: string; userAgent: string; info: Info[]; steps: Step[]; errors: string[] };

/** Thrown inside a step: the step did not pass, but the run is not failed by it. */
export class Warn extends Error {}

export const sleep = (ms: number) => new Promise<void>(done => setTimeout(done, ms));

const t0 = performance.now();
let run = 1;
let results: Results = { finished: false, startedAt: new Date().toISOString(), userAgent: navigator.userAgent, info: [], steps: [], errors: [] };
let queue: Promise<unknown> = Promise.resolve();
let shots = 0;

export const info = (): Promise<Info> => native.info();
export const rotate = (to: 'landscape' | 'portrait') => native.rotate({ to });
/** A folder of the app's own standing in for one the user picks: the system's dialog cannot be pressed from here. */
export const sandbox = (fresh: boolean) => native.sandbox({ fresh });
/** A file of that folder handed to the app as «Open with Diorame» hands it. */
export const openFile = (name: string) => native.openFile({ name });
/** A file of the test's folder: its thumbnail as the app's reader finds it, and as the system gives it (the extension). */
export const thumbnailOf = (name: string) => native.thumbnail({ name });
/** A double tap of the Pencil nobody made, as if the system's setting were `action`. */
export const pencilTap = (action: 'eraser' | 'previous') => native.pencilTap({ action });
/** Closes what the system put over the page (the share sheet); '' if there was nothing. */
export const dismiss = async () => (await native.dismiss()).shown;

export function log(text: string): void {
	const line = `[run ${run} +${((performance.now() - t0) / 1000).toFixed(1)}s] ${text}\n`;
	queue = queue.then(() => native.append({ name: 'log.txt', text: line })).catch(() => {});
}

/** Run 1 starts the results; a later run goes on from the file the run before left. */
export async function open(i: Info): Promise<void> {
	run = i.run;
	if (run > 1) {
		const previous = await native.read({ name: 'results.json' });
		if (previous.exists && previous.text) results = JSON.parse(previous.text);
	}
	results.info.push(i);
	await save();
}

const save = () => native.write({ name: 'results.json', text: JSON.stringify(results, null, '\t') });

export function noteError(text: string): void {
	if (results.errors.length < 60) results.errors.push(`run ${run}: ${text}`);
	log(`ERROR ${text}`);
}

/** One named check. Its body returns a line of detail, or throws: Warn for what must not fail the run. */
export async function step(id: string, body: () => Promise<string | void>, limitMs = 30_000): Promise<boolean> {
	const start = performance.now();
	log(`> ${id}`);
	let ok: Step['ok'] = true;
	let detail: string | undefined;
	try {
		const late = new Promise<never>((_, no) => setTimeout(() => no(new Error(`no answer in ${limitMs / 1000} s`)), limitMs));
		detail = (await Promise.race([body(), late])) || undefined;
	} catch (e) {
		ok = e instanceof Warn ? 'warn' : false;
		detail = e instanceof Error ? e.message : String(e);
	}
	const ms = Math.round(performance.now() - start);
	results.steps.push({ id, run, ok, ms, ...(detail ? { detail } : {}) });
	log(`${ok === true ? 'ok' : ok === 'warn' ? 'WARN' : 'FAIL'} ${id} (${ms} ms)${detail ? ' · ' + detail : ''}`);
	await save();
	return ok === true;
}

/** A screenshot of the whole simulator, taken by the Mac. Numbered in the order they are asked for. */
export async function shot(name: string): Promise<void> {
	await new Promise<void>(done => requestAnimationFrame(() => requestAnimationFrame(() => done())));
	await sleep(350);
	const file = `r${run}-${String(++shots).padStart(2, '0')}-${name}`;
	await native.write({ name: `shot-${file}.request`, text: '' });
	// The first screenshots of a simulator just booted take the Mac more than 15 s (run 51147802883): a shot that is not
	// waited for is taken a step late.
	for (let i = 0; i < 400; i++) {
		await sleep(150);
		if ((await native.exists({ name: `shot-${file}.done` })).exists) return;
	}
	log(`shot ${file}: the Mac did not answer`);
}

/** A file of bytes next to the results (the exported video), in pieces: nothing large crosses the bridge at once. */
export async function saveBinary(name: string, blob: Blob): Promise<void> {
	const PIECE = 3 * 128 * 1024; // a multiple of 3: the base64 pieces join without padding in between
	for (let at = 0; at < blob.size; at += PIECE) {
		const bytes = new Uint8Array(await blob.slice(at, at + PIECE).arrayBuffer());
		let binary = '';
		for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000) as unknown as number[]);
		await native.append({ name, text: btoa(binary), base64: true });
	}
}

/** Asks the Mac to close the app and open it again. Does not come back: the app is killed. */
export async function relaunch(): Promise<never> {
	await queue;
	await save();
	await native.write({ name: 'relaunch.request', text: '' });
	return new Promise<never>(() => {});
}

export async function finish(): Promise<void> {
	results.finished = true;
	await queue;
	await save();
}
