// The diorama viewer: a .dior to look into, not to draw on. The layers answer to the device's motion sensor
// (or to a finger where there is none); pinch and two fingers frame it, a slider changes the lens. Phones open it from
// the screen that tells them the editor is not for them; any device opens it with ?ver=1, and a scene by name with
// ?ver=<name> (constants/viewerScenes.ts). Its own lazy chunk, outside the editor: it reads no state and writes none (docs/mobile-parallax-investigacion.md, phase 1).
import { useEffect, useRef, useState } from 'react';
import { parseDior, type DiorProject } from '../canvas/diorRender';
import { T, Z_INDEX } from '../../../design-system/tokens';
import { CAN_SHAPE, ratioOf, type ShapeKey } from './ShapeBar';
import { FRAME, ViewerInside, ViewerOutside } from './ViewerControls';
import { IN_INK, MotionTrace } from './MotionTrace';
import { useDress } from './look';
import type { ErrorKey, ViewerParts } from './viewerParts';
import { LOW_WINDOW, useShortWindow, vignetteOf } from './viewerFxMenu';
import { flToMm, mmToFl } from '../../../utils/cinematic';
import { NO_FX_PICK, viewerFxToOpen, type ViewerFxPick } from '../../../utils/viewerFx';
import { exampleOpensOf, viewerSceneNameOf, viewerSceneOf } from '../../../constants/viewerScenes';
import { analytics } from '../../../analytics/analytics';
import { diorAccept } from '../../../utils/appleTouch';
import { SHARED_DIOR, forgetSharedDior, isSharedLaunch, keepSharedChoice, keepSharedDior, readSharedDior } from '../../../utils/sharedDior';
import { isReceiveLaunch, receiveRoomOf } from '../../../utils/sendDior';
import { newSendRoom } from '../../../utils/sendLink';
import { OWN_LOOK, type SentLook } from '../../../utils/viewerFraming';
import { isTouchDevice } from '../../../utils/formatExport';
import { createTiltInput, type TiltStatus } from '../../../utils/tiltInput';
import { createViewerEngine, VIEWER_DEFAULTS, VIEWER_FOCAL_MM, type ViewerEngine } from './viewerEngine';
import { clampMm, openIn } from './openIn';
import { createWakeKeeper } from './wakeKeeper';
import { ReceiveDior, SendPanel } from '../send/sendLazy';
import { changeSent, keepsSecondWindow, sendInWindow } from '../send/sendInWindow';
import { useTable } from '../table/useTable';
import { TOUCH_FIRST } from '../../../hooks/useIsMobile';
import { useCoversTheRest } from '../../../hooks/useCoversTheRest';
import type { TablePick } from '../../../utils/tablePick';
import type { ViewerAddress } from '../../../utils/viewerOpen';

const MAX_BYTES = SHARED_DIOR.maxBytes;
const TILT = { maxAngle: 14, range: VIEWER_DEFAULTS.reach, minCutoff: 1, beta: 0.02, returnSeconds: 6, invertX: false, invertY: false, screenTurn: 0 } as const;

// Upright phone: the top buttons lose their words. Tablets, even upright, keep them.
const PHONE_UPRIGHT = '(max-width: 600px) and (orientation: portrait)';
const usePhoneUpright = () => {
	const [on, setOn] = useState(() => window.matchMedia(PHONE_UPRIGHT).matches);
	useEffect(() => {
		const mq = window.matchMedia(PHONE_UPRIGHT);
		const update = () => setOn(mq.matches);
		mq.addEventListener('change', update);
		return () => mq.removeEventListener('change', update);
	}, []);
	return on;
};

// The shape last chosen, for the next time the viewer opens in this visit: drawing and looking alternate.
let lastShape: ShapeKey | null = null;

// The picture behind the table's card: it says what is coming, and nothing more. The engine rests meanwhile, so it is blurred once.
const HUSH = 'blur(10px)';

/** `project`: the drawing to show (the editor's own); without one, what the address names: the page's, or the
 *  link the editor was handed (`address`). Read once, on opening. `overEditor`: the editor is underneath
 *  and opens the files, so there is no «open» in here; `busy`: it is taking its time with one. */
export default function DioramaViewer({ onClose, project = null, focalLength = null, address = null, overEditor = false, busy = false }: { onClose?: () => void; project?: DiorProject | null; focalLength?: number | null; address?: ViewerAddress | null; overEditor?: boolean; busy?: boolean }) {
	const { search, hash } = address ?? window.location;
	const dress = useDress(), { ViewerInside: Inside, ViewerOutside: Outside } = dress ?? { ViewerInside, ViewerOutside };
	const rootRef = useRef<HTMLDivElement>(null);
	useCoversTheRest(rootRef);
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const fileRef = useRef<HTMLInputElement>(null);
	const windowRef = useRef<HTMLDivElement>(null);
	const short = useShortWindow(windowRef), low = useShortWindow(windowRef, LOW_WINDOW);
	const engineRef = useRef<ViewerEngine | null>(null);
	const motionAsked = useRef(false);   // «Activar movimiento» was tapped and its outcome is not counted yet
	// What to do with the drawing being opened once it is on screen: one that cannot be drawn is not kept for the next visit.
	const opening = useRef<{ keep?: { json: ArrayBuffer; look: SentLook }; wasKept?: boolean; left?: TablePick | null }>({});
	// The drawing on screen is the one kept for a reload: what is chosen for it is kept too.
	const [keptHere, setKeptHere] = useState(false);
	const loads = useRef(0);   // the last thing asked for wins: a slow example must not land over a file opened meanwhile
	const [tilt] = useState(() => createTiltInput({ ...TILT }));
	const [wake] = useState(createWakeKeeper);
	const [status, setStatus] = useState<TiltStatus>('idle');
	const [ready, setReady] = useState(false);
	const [error, setError] = useState<ErrorKey | null>(null);
	const [controls, setControls] = useState(true);
	const [framed, setFramed] = useState(false);
	const [focalMm, setFocalMm] = useState<number | null>(null);
	const [dark, setDark] = useState(false);
	// Which FX play (utils/viewerFx.ts): viewerFxToOpen, then whatever is chosen.
	const [fx, setFx] = useState<ViewerFxPick>(NO_FX_PICK);
	const [fxOpen, setFxOpen] = useState(false);
	const seenLoad = useRef(0);
	// A drawing on its way, and what has been touched meanwhile: it arrives with a theme and effects of its own, and these stay over them.
	const coming = useRef(true), touched = useRef<{ dark?: boolean; fx?: Partial<ViewerFxPick> }>({});
	const bring = (engine: ViewerEngine, drawing: DiorProject, look: SentLook, opens?: Parameters<typeof openIn>[4]) => openIn(engine, canvasRef.current!, drawing, look, opens, touched.current.dark);
	// A device to tilt, or a computer: there the mouse looks, and the drawing opens in the shape of a phone.
	const [canTilt] = useState(isTouchDevice);
	// The line that says what the mouse does goes once the framing has been moved: it is read, and it sits on the picture.
	const [mouseTaught, setMouseTaught] = useState(false);
	const [shape, setShape] = useState<ShapeKey>(() => project && CAN_SHAPE ? lastShape ?? (isTouchDevice() ? 'full' : 'phone') : 'full');
	const shownShape = useRef(shape);
	const ratio = ratioOf(shape);
	const phoneUpright = usePhoneUpright();
	const iconsOnly = phoneUpright || shape === 'phone';
	// «Enviar al móvil» (send/): the computer shows a QR code over its own drawing; the phone that scans it
	// opens this page asked to receive, and waits for the drawing instead of loading the example.
	const [sendOpen, setSendOpen] = useState<'look' | 'table' | null>(null);
	const [sendRoom] = useState(() => newSendRoom());
	// A computer sends from a window of its own, and the editor stays free; a phone or a tablet, from the panel.
	const [sendKey] = useState(() => (keepsSecondWindow(navigator, window.matchMedia(TOUCH_FIRST).matches) ? newSendRoom() : null));
	// The lens and the framing it is being looked at with, for the phone to open on.
	const sentLook = (): SentLook => ({ focalMm, framing: engineRef.current?.sentFraming ?? null, table: table.pick });
	const send = (what: 'look' | 'table') => { if (!sendKey || !project || !sendInWindow({ key: sendKey, room: sendRoom, project, look: sentLook(), table: what === 'table' }, () => setSendOpen(what))) setSendOpen(what); };
	const sendRef = useRef<HTMLButtonElement>(null), fxRef = useRef<HTMLButtonElement>(null);
	const [receiving, setReceiving] = useState(() => !project && isReceiveLaunch(search));
	// «Ponerlo en la mesa» (table/): this drawing over the camera; a computer sends it to a device that has one.
	const applyFx = (next: ViewerFxPick) => { setFx(next); engineRef.current?.setFxPick(next); };
	const table = useTable({ address: { search, hash }, fx, onFx: applyFx, drawing: () => engineRef.current?.project ?? null, sends: !!project });
	const pickKey = JSON.stringify(table.pick);
	useEffect(() => { if (keptHere) void keepSharedChoice(table.pick); }, [keptHere, pickKey]); // eslint-disable-line react-hooks/exhaustive-deps
	useEffect(() => { changeSent(sendKey, table.pick); }, [pickKey]); // eslint-disable-line react-hooks/exhaustive-deps
	// On its way to the table (Moisés): from the moment it lands until its card is closed, nothing else asks for attention.
	const [landing, setLanding] = useState(false);
	const hushed = table.isOpen || landing, shows = controls && !hushed;
	const tableRef = useRef(table); tableRef.current = table;
	useEffect(() => { engineRef.current?.rest(table.isOpen); }, [table.isOpen]);

	useEffect(() => {
		let disposed = false;
		// Without a drawing of the editor's: the one a computer is about to send (`receiving`), the file shared to the
		// installed app (utils/sharedDior.ts), the scene the address names (?ver=<name>), or the example.
		const shared = viewerSceneOf(search);
		const fromShare = !project && isSharedLaunch(search);
		analytics.viewerOpened(project ? 'editor' : receiving ? 'sent' : fromShare ? 'shared' : viewerSceneNameOf(search) ?? 'example');
		const engine = createViewerEngine(canvasRef.current!, tilt, { ...VIEWER_DEFAULTS, mouseLooks: !canTilt }, {
			onBaked: scene => {
				const fresh = engine.loadCount !== seenLoad.current;
				if (fresh || !coming.current) setReady(true);
				setLanding(false);
				setDark(scene.dark);
				// A new drawing starts with the FX of viewerFxToOpen; a bake at a new framing keeps what was chosen.
				if (fresh) {
					seenLoad.current = engine.loadCount;
					const { keep, left, wasKept } = opening.current, { asked, arrive, stranded } = tableRef.current;
					const own = { ...viewerFxToOpen(engine.fxPick, { guest: !project && canTilt, calm: window.matchMedia('(prefers-reduced-motion: reduce)').matches, sent: asked ? keep?.look.table : null, left }), ...touched.current.fx };
					coming.current = false; touched.current = {};
					setFx(own);
					engine.setFxPick(own);
					// Kept as a shared file is: reloading the page, or coming back to a tab the phone had dropped, opens it again.
					// The address stops naming the room.
					opening.current = {};
					if (keep && asked) arrive();
					if (wasKept) setKeptHere(true);
					// Not over the editor: its page is the drawing underneath.
					const mine = engine.loadCount;
					if (keep && !address) void keepSharedDior(keep.json, keep.look).then(kept => {
						if (!kept) return;
						if (engine.loadCount === mine) setKeptHere(true);
						// Not either where the link is what gets it to a browser with a table (TableElsewhere.tsx).
						if (!stranded) window.history.replaceState(null, '', SHARED_DIOR.action);
					});
				}
				setFocalMm(mm => mm ?? clampMm(flToMm(scene.focalLength)));
			},
			onError: () => {
				if (engine.loadCount !== seenLoad.current && opening.current.wasKept) void forgetSharedDior();
				setReady(true);
				setLanding(false);
				setError('viewer.error.open');
			},
			onFramed: moved => { setFramed(moved); if (moved) setMouseTaught(true); },
			onMove: () => { if (tilt.reading.status === 'granted') wake.poke(); },
			onTap: () => setControls(c => !c),
			onDoubleTap: () => { engine.recalibrate(); engine.resetFraming(); },
		});
		engineRef.current = engine;
		if (project) bring(engine, project, { ...OWN_LOOK, focalMm: focalLength === null || exampleOpensOf(project) ? null : flToMm(focalLength) });
		// Nothing to prepare yet: <ReceiveDior> says how the wait goes.
		else if (receiving) setReady(true);
		else if (fromShare) readSharedDior()
			.then(async got => {
				if (disposed || loads.current !== 0) return;
				// Nothing came (Chrome for Android dropped shared files for a while, crbug 561685220): say so; «Open» is right there.
				if (got.kind !== 'file') { setReady(true); setError(got.kind === 'tooBig' ? 'viewer.error.tooBig' : 'viewer.error.shared'); return; }
				const drawing = await parseDior(got.bytes);
				if (disposed || loads.current !== 0) return;
				opening.current = { wasKept: true, left: got.choice };
				tableRef.current.take(got.choice ?? got.table);
				bring(engine, drawing, got);
			})
			// Not a drawing: it is not kept for the next visit either.
			.catch(() => { void forgetSharedDior(); if (!disposed && loads.current === 0) { setReady(true); setError('viewer.error.open'); } });
		else fetch(shared.url)
			.then(res => { if (!res.ok) throw new Error(String(res.status)); return res.arrayBuffer(); })
			.then(parseDior)
			.then(project => {
				if (disposed || loads.current !== 0) return;
				bring(engine, project, shared.look ?? OWN_LOOK, shared.opens ?? null);
			})
			.catch(() => { if (!disposed && loads.current === 0) { setReady(true); setError('viewer.error.open'); } });
		// The sensor says «no data» or «denied» some time after the tap: the buttons follow it.
		// The same poll counts how a request for the sensor ended, once: the promise of request() resolves while the status
		// is still «asking» («granted» comes with the first reading, «no data» with a timer).
		const poll = window.setInterval(() => {
			const s = tilt.reading.status;
			setStatus(s);
			if (motionAsked.current && s !== 'idle' && s !== 'asking') { motionAsked.current = false; analytics.viewerMotion(s); }
		}, 300);
		const onHide = () => { if (document.visibilityState !== 'visible') wake.release(); };
		document.addEventListener('visibilitychange', onHide);
		// Another code scanned into a page that still has the address of the first: only what follows the # changes, and
		// the page would not start over by itself.
		const onRoom = () => { if (!project && !address && isReceiveLaunch(window.location.search)) window.location.reload(); };
		window.addEventListener('hashchange', onRoom);
		return () => {
			disposed = true;
			window.clearInterval(poll);
			document.removeEventListener('visibilitychange', onHide);
			window.removeEventListener('hashchange', onRoom);
			tilt.stop();
			wake.release();
			engine.dispose();
			engineRef.current = null;
		};
	}, [tilt, wake]); // eslint-disable-line react-hooks/exhaustive-deps

	// A drawing from outside: a file picked, or one sent from another device (`look`: how it was being looked at).
	// `keep`: its bytes, for the next visit.
	const show = async (bytes: () => ArrayBuffer | Promise<ArrayBuffer>, look: SentLook = OWN_LOOK, keep?: ArrayBuffer) => {
		const mine = ++loads.current;
		setReceiving(false);
		setLanding(!!keep && tableRef.current.asked);
		setKeptHere(false);
		setError(null);
		setReady(false);
		coming.current = true;
		try {
			const drawing = await parseDior(await bytes());
			if (mine !== loads.current) return;
			setFocalMm(null);
			opening.current = keep ? { keep: { json: keep, look } } : {};
			tableRef.current.take(look.table);
			if (engineRef.current) bring(engineRef.current, drawing, look);
		} catch {
			if (mine !== loads.current) return;
			// The one there was is still on screen, with what has been touched.
			if (seenLoad.current) { coming.current = false; touched.current = {}; }
			setReady(true);
			setLanding(false);
			setError('viewer.error.open');
		}
	};
	const openFile = (e: React.ChangeEvent<HTMLInputElement>) => {
		const file = e.target.files?.[0];
		e.target.value = '';
		if (!file) return;
		// A file picked instead of waiting for the one being sent.
		setReceiving(false);
		if (file.size > MAX_BYTES) { setError('viewer.error.tooBig'); return; }
		void show(() => file.arrayBuffer());
	};
	const onReceived = (json: ArrayBuffer, look: SentLook) => { void show(() => json, look, json); };
	// First statement of the tap: iOS only shows its dialog from here.
	const motionOn = () => { motionAsked.current = true; void tilt.request().then(setStatus); };
	const motionOff = () => { motionAsked.current = false; tilt.stop(); tilt.recentre(); wake.release(); setStatus(tilt.reading.status); };
	const onFocal = (mm: number) => {
		setFocalMm(mm);
		engineRef.current?.setFocal(mmToFl(mm));
	};
	// With nothing loaded (the open failed) there is no bake to wait for: «preparing» would never go away.
	const toggleDark = () => { if (coming.current) touched.current.dark = !dark; setDark(!dark); if (focalMm !== null) setReady(false); engineRef.current?.setDark(!dark); };

	useEffect(() => {
		const onKey = (e: KeyboardEvent) => {
			// A question over the viewer («Cambios sin guardar») answers its own keys.
			if (e.key !== 'Escape' || [...document.querySelectorAll('[aria-modal="true"]')].some(m => !rootRef.current?.contains(m))) return;
			if (table.isOpen) table.close();
			else if (sendOpen) { setSendOpen(null); sendRef.current?.focus(); }
			else if (fxOpen) { setFxOpen(false); fxRef.current?.focus(); }
			else onClose?.();
		};
		window.addEventListener('keydown', onKey);
		return () => window.removeEventListener('keydown', onKey);
	}, [onClose, sendOpen, fxOpen, table.isOpen]); // eslint-disable-line react-hooks/exhaustive-deps

	// Another shape: the window is laid out first, then the drawing opens in it as it would on that device.
	useEffect(() => {
		if (shownShape.current === shape) return;
		shownShape.current = shape;
		if (focalMm !== null) setReady(false);
		engineRef.current?.reframe();
	}, [shape]); // eslint-disable-line react-hooks/exhaustive-deps
	const pickShape = (key: ShapeKey) => { lastShape = key; setShape(key); };

	const toggleFx = (key: keyof ViewerFxPick) => { if (coming.current) touched.current.fx = { ...touched.current.fx, [key]: !fx[key] }; applyFx({ ...fx, [key]: !fx[key] }); };
	const anyFx = fx.grunge || fx.particles || fx.wiggle || (fx.ink && table.walks) || fx.vignette;
	const vignette = fx.vignette ? engineRef.current?.vignette ?? null : null;
	const edge = (side: 'top' | 'bottom' | 'left' | 'right') => `max(${FRAME.width}px, env(safe-area-inset-${side}))`;
	const pickFile = () => fileRef.current?.click();
	const parts: ViewerParts = {
		dark, ready, busy, receiving, error, shows, sends: !!project, overEditor, framed, iconsOnly, phoneUpright, short, low, fx, anyFx, fxOpen, focalMm, canTilt, mouseTaught, status, shape, table, fxRef, sendRef, edge, onClose,
		trace: <MotionTrace start={ready} look={dress ? IN_INK : undefined} />, focalRange: VIEWER_FOCAL_MM, canShape: CAN_SHAPE,
		receiver: receiving && <ReceiveDior room={receiveRoomOf(hash)} onDrawing={onReceived} onOpenFile={overEditor ? undefined : pickFile} />,
		onOpen: pickFile, onErrorRead: () => setError(null), onResetFraming: () => engineRef.current?.resetFraming(), onFxOpen: () => setFxOpen(o => !o), onFx: toggleFx,
		onDark: toggleDark, onRecalibrate: () => engineRef.current?.recalibrate(), onMotion: motionOn, onMotionOff: motionOff, onFocal, onShape: pickShape, onSend: send,
	};
	return (
		<div ref={rootRef} tabIndex={-1} className={dress ? 'nv' : undefined} data-nu={dress ? (dark ? 'dark' : 'light') : undefined} style={{ position: 'fixed', inset: 0, zIndex: Z_INDEX.viewer, outline: 'none', background: dress ? 'var(--nu-body)' : dark ? FRAME.dark : FRAME.light, transition: 'background 0.3s', overflow: 'hidden', touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none' }}>
		<div style={{ position: 'absolute', top: edge('top'), bottom: `calc(${edge('bottom')} + var(--nv-row, 0px))`, left: edge('left'), right: edge('right'), display: 'flex', alignItems: 'center', justifyContent: 'center', containerType: ratio ? 'size' : undefined }}>
		<div ref={windowRef} className={dress ? 'nv-window' : undefined} style={{ position: 'relative', flex: 'none', width: ratio ? `min(100cqw, calc(100cqh * ${ratio}))` : '100%', height: ratio ? `min(100cqh, calc(100cqw / ${ratio}))` : '100%', borderRadius: dress ? undefined : FRAME.radius, overflow: dress ? undefined : 'hidden', background: dress ? 'var(--nu-paper)' : T.viewer.ink }}>
			<canvas ref={canvasRef} style={{ visibility: dress && (receiving || focalMm === null) ? 'hidden' : undefined, position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', touchAction: 'none', filter: table.isOpen ? HUSH : undefined, transform: table.isOpen ? 'scale(1.08)' : undefined }} />
			{/* Over the picture and under every control; it stays put while the picture moves */}
			{vignette !== null && <div aria-hidden style={{ position: 'absolute', inset: 0, background: vignetteOf(vignette), pointerEvents: 'none' }} />}
			{/* A hairline where the window meets its frame: a dark scene still shows its edge. The new interface draws its own */}
			{!dress && <div aria-hidden style={{ position: 'absolute', inset: 0, borderRadius: FRAME.radius, boxShadow: `inset 0 0 0 1px ${dark ? FRAME.darkEdge : FRAME.lightEdge}`, pointerEvents: 'none' }} />}
			<input ref={fileRef} type="file" accept={diorAccept()} style={{ display: 'none' }} onChange={openFile} />
			<Inside {...parts} />
		</div>
		</div>
			<Outside {...parts} />
			{sendOpen && project && <SendPanel room={sendRoom} project={project} look={sentLook()} table={sendOpen === 'table'} onClose={() => setSendOpen(null)} />}
			{table.screen}
		</div>
	);
}
