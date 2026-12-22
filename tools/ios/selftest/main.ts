// Self-test of the iPad app (docs/ipad-app.md). Entry of the page side: vite.ios.config.ts adds it to index.html in mode
// `ios-test` only. It does nothing unless the app was started with DIORAME_SELFTEST=1 (tools/ios/selftest-run.sh).
// Two runs of the app: the first checks the WebKit it runs in, the user's files (files.ts) and walks through Draw, Cinema,
// the MP4 and Super Riso; then the Mac closes the app and opens it again, and the second checks what must survive that:
// storage, the autosave, and the files reached again through what IndexedDB kept.
import { finish, info, log, noteError, open, relaunch, rotate, shot, sleep, step, Warn, type Info } from './bridge';
import { environment, readMarker, writeMarker } from './checks';
import { watchToasts } from './dom';
import { autosaveWritten, drawStroke, loadExample, restoreAutosave, superRiso, superRisoOff, toCinema, pencilDoubleTap } from './flow';
import { captureDownloads, exportVideo } from './video';
import { filesAfterRestart, filesFirst, openWith, thumbnails } from './files';
import { copyAfterRestart, copyGoneAfterRestore, copyWritten } from './copy';

const turn = (to: 'landscape' | 'portrait') => async () => {
	const turned = await rotate(to);
	await sleep(600);
	const wide = innerWidth > innerHeight;
	if (wide !== (to === 'landscape')) throw new Warn(`asked for ${to}, the page is ${innerWidth}x${innerHeight}${turned.refused ? ' · ' + turned.refused : ''}`);
	return `${innerWidth}x${innerHeight}`;
};

async function first(device: Info): Promise<void> {
	await step('launch', async () => `${device.device} · ${device.model} · ${device.system} · view ${device.width}x${device.height}`);
	await step('landscape', turn('landscape'));
	await environment();
	await writeMarker();
	await filesFirst();
	if (await step('example-in-draw', loadExample, 150_000)) {
		await shot('draw');
		await step('stroke', drawStroke);
		await shot('stroke');
		await step('autosave-written', autosaveWritten);
		await copyWritten();
		if (await step('cinema', toCinema)) {
			await shot('cinema');
			// Super Riso before the video: in the simulator the video stops and its dialog stays up (run 51156154255),
			// and whatever came after it was measured under that dialog.
			await step('super-riso', superRiso, 180_000);
			await shot('super-riso');
			await superRisoOff();
			await step('video-mp4', exportVideo, 480_000);
			await shot('after-video');
		}
	}
	await relaunch();
}

async function second(): Promise<void> {
	await step('landscape-after-restart', turn('landscape'));
	await readMarker();
	await filesAfterRestart();
	await copyAfterRestart();
	await step('autosave-restored', restoreAutosave, 150_000);
	await shot('restored');
	await copyGoneAfterRestore();
	await step('open-with', openWith, 120_000);
	await shot('opened');
	await thumbnails();
	await step('pencil-double-tap', pencilDoubleTap, 40_000);
	await step('portrait', turn('portrait'));
	await shot('portrait');
}

async function main(): Promise<void> {
	let device: Info;
	try { device = await info(); } catch { return; }
	if (!device.enabled) return;
	await open(device);
	window.addEventListener('error', e => noteError(`${e.message} (${e.filename}:${e.lineno})`));
	window.addEventListener('unhandledrejection', e => noteError(`unhandled rejection: ${e.reason instanceof Error ? e.reason.message : String(e.reason)}`));
	for (const level of ['warn', 'error'] as const) {
		const original = console[level].bind(console);
		console[level] = (...args: unknown[]) => { log(`console.${level}: ${args.map(a => a instanceof Error ? a.message : String(a)).join(' ').slice(0, 400)}`); original(...args); };
	}
	watchToasts();
	captureDownloads();
	await step(`run-${device.run}`, async () => { if (device.run === 1) await first(device); else await second(); }, 1_200_000);
	await finish();
}

void main();
