// The diorama viewer (v3.31.15): a .dior to look into, not to draw on. The layers answer to the device's motion sensor
// (or to a finger where there is none); pinch and two fingers frame it, a slider changes the lens. Phones open it from
// the screen that tells them the editor is not for them; any device opens it with ?ver=1, and a scene by name with
// ?ver=<name> (constants/viewerScenes.ts). Its own lazy chunk, outside the editor: it reads no state and writes none (docs/mobile-parallax-investigacion.md, phase 1).
import { useEffect, useRef, useState } from 'react';
import { parseDior, stateOf, type DiorProject } from '../canvas/diorRender';
import { Ico } from '../../../design-system';
import { BLUR, RADIUS, T, TYPE } from '../../../design-system/tokens';
import { MotionTrace } from './MotionTrace';
import logoImg from 'figma:asset/logo-symbol-ui.png';
import { useTranslation } from '../../../i18n';
import { flToMm, mmToFl } from '../../../utils/cinematic';
import { viewerLens } from '../../../utils/viewerLens';
import { NO_FX_PICK, viewerFxToOpen, type ViewerFxPick } from '../../../utils/viewerFx';
import { exampleOpensOf, viewerSceneNameOf, viewerSceneOf } from '../../../constants/viewerScenes';
import { analytics } from '../../../analytics/analytics';
import { diorAccept } from '../../../utils/appleTouch';
import { SHARED_DIOR, forgetSharedDior, isSharedLaunch, keepSharedDior, readSharedDior } from '../../../utils/sharedDior';
import { isReceiveLaunch, receiveRoomOf } from '../../../utils/sendDior';
import { newSendRoom } from '../../../utils/sendLink';
import { framingOn, OWN_LOOK, type SentLook } from '../../../utils/viewerFraming';
import { isTouchDevice } from '../../../utils/formatExport';
import { createTiltInput, type TiltStatus } from '../../../utils/tiltInput';
import { createViewerEngine, VIEWER_DEFAULTS, VIEWER_FOCAL_MM, type ViewerEngine } from './viewerEngine';
import { createWakeKeeper } from './wakeKeeper';
import { CHIP, ROUND, SOLID } from './viewerStyles';
import { ReceiveDior, SendPanel } from '../send/sendLazy';
import { keepsSecondWindow, sendInWindow } from '../send/sendInWindow';
import { TOUCH_FIRST } from '../../../hooks/useIsMobile';

const clampMm = (mm: number) => Math.max(VIEWER_FOCAL_MM.min, Math.min(VIEWER_FOCAL_MM.max, mm));
// The lens a drawing opens with (utils/viewerLens.ts), always inside the viewer's range: the slider used to show 100 mm
// for a 24 mm project while the scene was drawn at 24 (v3.31.27).
const lensOf = (project: DiorProject): number => {
	const s = stateOf(project);
	return mmToFl(clampMm(flToMm(viewerLens({ drawing: false, cinematicType: s.cinematicType, focalLength: s.focalLength }))));
};
// How a drawing opens: as it was being looked at when it was sent; if not, the example has a framing of its own, for an
// upright screen and for a wide one; any other shows the whole scene with its own lens.
const openIn = (engine: ViewerEngine, canvas: HTMLCanvasElement, drawing: DiorProject, look: SentLook, opens = exampleOpensOf(drawing)) => {
	const on = (screen: number) => opens![screen > 1 ? 'landscape' : 'portrait'], { framing } = look;
	const mm = look.focalMm ?? (opens ? on(canvas.clientWidth / canvas.clientHeight).focalMm : null);
	engine.load(drawing, mm === null ? lensOf(drawing) : mmToFl(clampMm(mm)), null, framing ? screen => framingOn(framing, screen) : opens ? on : null);
};
const MAX_BYTES = SHARED_DIOR.maxBytes;
const TILT = { maxAngle: 14, range: VIEWER_DEFAULTS.reach, minCutoff: 1, beta: 0.02, returnSeconds: 6, invertX: false, invertY: false, screenTurn: 0 } as const;

// Upright phone: the top buttons lose their words (v3.31.29). Tablets, even upright, keep them.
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

const FX_CHOICES = [
	{ key: 'grunge', icon: 'fx-grunge', label: 'fx.texture.grunge.label' },
	{ key: 'particles', icon: 'fx-particles', label: 'fx.atmosphere.particles.label' },
	{ key: 'wiggle', icon: 'fx-wiggle', label: 'fx.atmosphere.stopMotion.label' },
] as const;

// The window the drawing is looked at through (v3.31.43): the screen itself, or the shape of a device, to see from a
// computer what a phone or a tablet crops. `ratio`: width ÷ height. Offered with the editor's own drawing (the «Diorama»
// button): whoever opens a link looks at it on the screen they have.
const SHAPES = [
	{ key: 'phone', icon: 'phone', ratio: 9 / 19.5, label: 'viewer.shape.phone' },
	{ key: 'phoneWide', icon: 'phone-wide', ratio: 19.5 / 9, label: 'viewer.shape.phoneWide' },
	{ key: 'tablet', icon: 'tablet-wide', ratio: 4 / 3, label: 'viewer.shape.tablet' },
	{ key: 'full', icon: 'monitor', ratio: null, label: 'viewer.shape.full' },
] as const;
type ShapeKey = typeof SHAPES[number]['key'];
// The shape last chosen, for the next time the viewer opens in this visit: drawing and looking alternate.
let lastShape: ShapeKey | null = null;
// The window is sized in container units: a browser without them (Safari before 16) looks through the whole screen.
const CAN_SHAPE = typeof CSS !== 'undefined' && CSS.supports('width', '1cqw');

type ErrorKey = 'viewer.error.open' | 'viewer.error.tooBig' | 'viewer.error.shared';

const SHAPE_BAR: React.CSSProperties = {
	position: 'absolute', display: 'flex', flexDirection: 'column', gap: 4, padding: 4, borderRadius: RADIUS.pill,
	background: T.viewer.glass, backdropFilter: BLUR.viewer, WebkitBackdropFilter: BLUR.viewer,
};
const SHAPE_BUTTON: React.CSSProperties = {
	display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 40, height: 40, padding: 0, border: 0,
	borderRadius: 999, color: T.white, background: 'transparent', cursor: 'pointer',
};
// The outer frame (v3.31.22, Moisés: «no estás en Diorame como tal, sino en algo especial»): the diorama is a rounded
// window in a surround, not the editor's full-bleed canvas. Thin, so a phone loses little picture. The surround takes
// the scene's theme (v3.31.24): the editor's white bars in light, its dark ones in dark.
const FRAME = { width: 14, radius: 26, light: '#ffffff', dark: '#161616', lightEdge: 'rgba(0,0,0,0.14)', darkEdge: 'rgba(255,255,255,0.14)' } as const;

/** `project`: the drawing to show (the editor's own, v3.31.25); without one, the example scene. Read once, on opening. */
export default function DioramaViewer({ onClose, project = null, focalLength = null }: { onClose?: () => void; project?: DiorProject | null; focalLength?: number | null }) {
	const { t } = useTranslation();
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const fileRef = useRef<HTMLInputElement>(null);
	const engineRef = useRef<ViewerEngine | null>(null);
	const motionAsked = useRef(false);   // «Activar movimiento» was tapped and its outcome is not counted yet
	// What to do with the drawing being opened once it is on screen: one that cannot be drawn is not kept for the next visit.
	const opening = useRef<{ keep?: { json: ArrayBuffer; look: SentLook }; wasKept?: boolean }>({});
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
	// A device to tilt, or a computer: there the mouse looks, and the drawing opens in the shape of a phone.
	const [canTilt] = useState(isTouchDevice);
	// The line that says what the mouse does goes once the framing has been moved: it is read, and it sits on the picture.
	const [mouseTaught, setMouseTaught] = useState(false);
	const [shape, setShape] = useState<ShapeKey>(() => project && CAN_SHAPE ? lastShape ?? (isTouchDevice() ? 'full' : 'phone') : 'full');
	const shownShape = useRef(shape);
	const ratio = SHAPES.find(s => s.key === shape)!.ratio;
	const phoneUpright = usePhoneUpright();
	const iconsOnly = phoneUpright || shape === 'phone';
	// «Enviar al móvil» (v3.31.49, send/): the computer shows a QR code over its own drawing; the phone that scans it
	// opens this page asked to receive, and waits for the drawing instead of loading the example.
	const [sendOpen, setSendOpen] = useState(false);
	const [sendRoom] = useState(() => newSendRoom());
	// A computer sends from a window of its own, and the editor stays free (v3.31.57); a phone or a tablet, from the panel.
	const [sendKey] = useState(() => (keepsSecondWindow(navigator, window.matchMedia(TOUCH_FIRST).matches) ? newSendRoom() : null));
	const send = () => { if (!sendKey || !project || !sendInWindow({ key: sendKey, room: sendRoom, project, look: { focalMm, framing: engineRef.current?.sentFraming ?? null } }, () => setSendOpen(true))) setSendOpen(true); };
	const sendRef = useRef<HTMLButtonElement>(null);
	const [receiving, setReceiving] = useState(() => !project && isReceiveLaunch(window.location.search));

	useEffect(() => {
		let disposed = false;
		// Without a drawing of the editor's: the one a computer is about to send (`receiving`), the file shared to the
		// installed app (utils/sharedDior.ts), the scene the address names (?ver=<name>), or the example.
		const shared = viewerSceneOf(window.location.search);
		const fromShare = !project && isSharedLaunch(window.location.search);
		analytics.viewerOpened(project ? 'editor' : receiving ? 'sent' : fromShare ? 'shared' : viewerSceneNameOf(window.location.search) ?? 'example');
		const engine = createViewerEngine(canvasRef.current!, tilt, { ...VIEWER_DEFAULTS, mouseLooks: !canTilt }, {
			onBaked: scene => {
				setReady(true);
				setDark(scene.dark);
				// A new drawing starts with the FX of viewerFxToOpen; a bake at a new framing keeps what was chosen.
				if (engine.loadCount !== seenLoad.current) {
					seenLoad.current = engine.loadCount;
					const own = viewerFxToOpen(engine.fxPick, { guest: !project && canTilt, calm: window.matchMedia('(prefers-reduced-motion: reduce)').matches });
					setFx(own);
					engine.setFxPick(own);
					// Kept as a shared file is: reloading the page, or coming back to a tab the phone had dropped, opens it again.
					// The address stops naming the room.
					const { keep } = opening.current;
					opening.current = {};
					if (keep) void keepSharedDior(keep.json, keep.look).then(kept => { if (kept) window.history.replaceState(null, '', SHARED_DIOR.action); });
				}
				setFocalMm(mm => mm ?? clampMm(flToMm(scene.focalLength)));
			},
			onError: () => {
				if (engine.loadCount !== seenLoad.current && opening.current.wasKept) void forgetSharedDior();
				setReady(true);
				setError('viewer.error.open');
			},
			onFramed: moved => { setFramed(moved); if (moved) setMouseTaught(true); },
			onMove: () => { if (tilt.reading.status === 'granted') wake.poke(); },
			onTap: () => setControls(c => !c),
			onDoubleTap: () => { engine.recalibrate(); engine.resetFraming(); },
		});
		engineRef.current = engine;
		if (project) openIn(engine, canvasRef.current!, project, { ...OWN_LOOK, focalMm: focalLength === null || exampleOpensOf(project) ? null : flToMm(focalLength) });
		// Nothing to prepare yet: <ReceiveDior> says how the wait goes.
		else if (receiving) setReady(true);
		else if (fromShare) readSharedDior()
			.then(async got => {
				if (disposed || loads.current !== 0) return;
				// Nothing came (Chrome for Android dropped shared files for a while, crbug 561685220): say so; «Open» is right there.
				if (got.kind !== 'file') { setReady(true); setError(got.kind === 'tooBig' ? 'viewer.error.tooBig' : 'viewer.error.shared'); return; }
				const drawing = await parseDior(got.bytes);
				if (disposed || loads.current !== 0) return;
				opening.current = { wasKept: true };
				openIn(engine, canvasRef.current!, drawing, got);
			})
			// Not a drawing: it is not kept for the next visit either.
			.catch(() => { void forgetSharedDior(); if (!disposed && loads.current === 0) { setReady(true); setError('viewer.error.open'); } });
		else fetch(shared.url)
			.then(res => { if (!res.ok) throw new Error(String(res.status)); return res.arrayBuffer(); })
			.then(parseDior)
			.then(project => {
				if (disposed || loads.current !== 0) return;
				openIn(engine, canvasRef.current!, project, OWN_LOOK, shared.opens ?? null);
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
		const onRoom = () => { if (!project && isReceiveLaunch(window.location.search)) window.location.reload(); };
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
		setError(null);
		setReady(false);
		try {
			const drawing = await parseDior(await bytes());
			if (mine !== loads.current) return;
			setFocalMm(null);
			opening.current = keep ? { keep: { json: keep, look } } : {};
			if (engineRef.current) openIn(engineRef.current, canvasRef.current!, drawing, look);
		} catch {
			if (mine !== loads.current) return;
			setReady(true);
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
	const onFocal = (e: React.ChangeEvent<HTMLInputElement>) => {
		const mm = Number(e.target.value);
		setFocalMm(mm);
		engineRef.current?.setFocal(mmToFl(mm));
	};
	// With nothing loaded (the open failed) there is no bake to wait for: «preparing» would never go away.
	const toggleDark = () => { setDark(!dark); if (focalMm !== null) setReady(false); engineRef.current?.setDark(!dark); };

	useEffect(() => {
		if (!onClose) return;
		const onKey = (e: KeyboardEvent) => { if (e.key !== 'Escape') return; if (sendOpen) { setSendOpen(false); sendRef.current?.focus(); } else onClose(); };
		window.addEventListener('keydown', onKey);
		return () => window.removeEventListener('keydown', onKey);
	}, [onClose, sendOpen]);

	// Another shape: the window is laid out first, then the drawing opens in it as it would on that device.
	useEffect(() => {
		if (shownShape.current === shape) return;
		shownShape.current = shape;
		if (focalMm !== null) setReady(false);
		engineRef.current?.reframe();
	}, [shape]); // eslint-disable-line react-hooks/exhaustive-deps
	const pickShape = (key: ShapeKey) => { lastShape = key; setShape(key); };

	const toggleFx = (key: keyof ViewerFxPick) => { const next = { ...fx, [key]: !fx[key] }; setFx(next); engineRef.current?.setFxPick(next); };
	const anyFx = fx.grunge || fx.particles || fx.wiggle;
	const sensorOn = status === 'granted';
	const refused = status === 'denied' || status === 'nodata' || status === 'unsupported';
	const edge = (side: 'top' | 'bottom' | 'left' | 'right') => `max(${FRAME.width}px, env(safe-area-inset-${side}))`;
	return (
		<div style={{ position: 'fixed', inset: 0, zIndex: 10000, background: dark ? FRAME.dark : FRAME.light, transition: 'background 0.3s', overflow: 'hidden', touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none' }}>
		<div style={{ position: 'absolute', top: edge('top'), bottom: edge('bottom'), left: edge('left'), right: edge('right'), display: 'flex', alignItems: 'center', justifyContent: 'center', containerType: ratio ? 'size' : undefined }}>
		<div style={{ position: 'relative', flex: 'none', width: ratio ? `min(100cqw, calc(100cqh * ${ratio}))` : '100%', height: ratio ? `min(100cqh, calc(100cqw / ${ratio}))` : '100%', borderRadius: FRAME.radius, overflow: 'hidden', background: T.viewer.ink }}>
			<canvas ref={canvasRef} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', touchAction: 'none' }} />
			{/* A hairline where the window meets its frame: a dark scene still shows its edge */}
			<div aria-hidden style={{ position: 'absolute', inset: 0, borderRadius: FRAME.radius, boxShadow: `inset 0 0 0 1px ${dark ? FRAME.darkEdge : FRAME.lightEdge}`, pointerEvents: 'none' }} />
			<input ref={fileRef} type="file" accept={diorAccept()} style={{ display: 'none' }} onChange={openFile} />
			{!ready && (
				<div style={{ position: 'absolute', left: 0, right: 0, top: '46%', textAlign: 'center', pointerEvents: 'none' }}>
					<span style={{ ...CHIP, cursor: 'default' }}>{t('viewer.loading')}</span>
				</div>
			)}
			{receiving && <ReceiveDior room={receiveRoomOf(window.location.hash)} onDrawing={onReceived} onOpenFile={() => fileRef.current?.click()} />}
			{error && (
				<div style={{ position: 'absolute', left: 16, right: 16, top: '46%', textAlign: 'center' }}>
					<button type="button" style={{ ...SOLID, height: 'auto', padding: '12px 18px' }} onClick={() => setError(null)}>{t(error)}</button>
				</div>
			)}
			{controls && (
				<>
					{/* Same order and side as the editor's top bar: file on the left (open), the theme last on the right */}
					<div style={{ position: 'absolute', top: 12, left: 12, right: 12, display: 'flex', gap: 8, pointerEvents: 'none' }}>
						{onClose && (
							<button type="button" aria-label={t('viewer.close')} title={t('viewer.close')} onClick={onClose} style={{ ...ROUND, pointerEvents: 'auto' }}><Ico name="x" size={20} /></button>
						)}
						<button type="button" aria-label={t('viewer.open')} title={t('viewer.open')} onClick={() => fileRef.current?.click()} style={{ ...(iconsOnly ? ROUND : CHIP), pointerEvents: 'auto' }}>
							<Ico name="open" size={18} />{!iconsOnly && t('viewer.open')}
						</button>
						<span style={{ flex: 1 }} />
						{framed && (
							<button type="button" aria-label={t('viewer.resetFraming')} title={t('viewer.resetFraming')} onClick={() => engineRef.current?.resetFraming()} style={{ ...(iconsOnly ? ROUND : CHIP), pointerEvents: 'auto' }}>
								<Ico name="maximize" size={18} />{!iconsOnly && t('viewer.resetFraming')}
							</button>
						)}
						<button type="button" aria-expanded={fxOpen} aria-label={t('viewer.fx')} title={t('viewer.fx')} onClick={() => setFxOpen(o => !o)} style={{ ...ROUND, pointerEvents: 'auto', opacity: anyFx || fxOpen ? 1 : 0.55 }}>
							<Ico name="sparkles" size={20} />
						</button>
						<button type="button" aria-label={t(dark ? 'viewer.theme.light' : 'viewer.theme.dark')} title={t(dark ? 'viewer.theme.light' : 'viewer.theme.dark')} onClick={toggleDark} style={{ ...ROUND, pointerEvents: 'auto' }}>
							<Ico name={dark ? 'sun' : 'moon'} size={20} />
						</button>
					</div>
					{/* The FX whoever looks can turn on and off: they start as the drawing has them */}
					{fxOpen && (
						<div style={{ position: 'absolute', top: 64, right: 12, pointerEvents: 'auto', display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 8 }}>
							{FX_CHOICES.map(c => (
								<button key={c.key} type="button" aria-pressed={fx[c.key]} onClick={() => toggleFx(c.key)} style={{ ...(fx[c.key] ? SOLID : CHIP), justifyContent: 'flex-start' }}>
									<Ico name={c.icon} size={18} />{t(c.label)}
								</button>
							))}
						</div>
					)}
					{/* The fly: Diorame's mark, shown with the interface and gone with it (the same tap). An upright phone has no room
					    for it next to a fifth button («Reset framing», when there is one to close too): it gives way. */}
					{!(framed && iconsOnly && onClose) && <img src={logoImg} alt="" aria-hidden draggable={false} style={{ position: 'absolute', top: 20, left: '50%', transform: 'translateX(-50%)', height: 28, opacity: 0.85, pointerEvents: 'none' }} />}
					{/* Nothing to look into yet while a drawing is on its way: these would sit on the message (v3.31.50) */}
					{!receiving && <div style={{ position: 'absolute', left: 12, right: 12, bottom: 16, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, pointerEvents: 'none' }}>
						{!sensorOn && (canTilt || !mouseTaught) && (
							<span style={{ font: `500 13px ${TYPE.manrope}`, color: T.white, textShadow: '0 1px 6px rgba(0,0,0,0.7)', textAlign: 'center' }}>
								{t(!canTilt ? 'viewer.mouse.hint' : status === 'denied' ? 'viewer.motion.denied' : refused ? 'viewer.motion.nodata' : 'viewer.motion.hint')}
							</span>
						)}
						{focalMm !== null && (
							<label style={{ ...CHIP, width: '100%', maxWidth: 420, cursor: 'default', pointerEvents: 'auto' }}>
								<Ico name="ctrl-focal" size={18} />
								<input type="range" aria-label={t('viewer.focal')} min={Math.min(VIEWER_FOCAL_MM.min, focalMm)} max={Math.max(VIEWER_FOCAL_MM.max, focalMm)} step={1} value={focalMm} onChange={onFocal} style={{ flex: 1, minWidth: 0, touchAction: 'pan-x' }} />
								<span style={{ minWidth: 52, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{`${focalMm}mm`}</span>
							</label>
						)}
						{canTilt && <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center', pointerEvents: 'auto' }}>
							{sensorOn ? (
								<>
									<button type="button" onClick={() => engineRef.current?.recalibrate()} style={SOLID}><Ico name="target" size={18} />{t('viewer.recalibrate')}</button>
									<button type="button" onClick={motionOff} style={CHIP}><Ico name="pause" size={18} />{t('viewer.motion.off')}</button>
								</>
							) : status !== 'nodata' && status !== 'unsupported' && (
								<button type="button" onClick={motionOn} style={{ ...SOLID, position: 'relative', isolation: 'isolate' }}>
									<Ico name="play" size={18} />{t(status === 'denied' ? 'viewer.motion.retry' : 'viewer.motion.enable')}
									<MotionTrace start={ready} />
								</button>
							)}
						</div>}
					</div>}
				</>
			)}
		</div>
		</div>
			{/* The device to look through, at the foot of the screen's left side: on the surround when the window leaves it free */}
			{controls && project && CAN_SHAPE && (
				<div role="group" aria-label={t('viewer.shape')} style={{ ...SHAPE_BAR, left: `calc(${edge('left')} + 12px)`, bottom: `calc(${edge('bottom')} + 16px)` }}>
					{SHAPES.map(s => (
						<button key={s.key} type="button" aria-pressed={shape === s.key} aria-label={t(s.label)} title={t(s.label)} onClick={() => pickShape(s.key)} style={shape === s.key ? { ...SHAPE_BUTTON, color: T.viewer.ink, background: T.white } : SHAPE_BUTTON}>
							<Ico name={s.icon} size={20} />
						</button>
					))}
				</div>
			)}
			{/* «Enviar al móvil», over the device shapes: this drawing, on the device itself */}
			{controls && project && onClose && (
				<button ref={sendRef} type="button" onClick={send} style={{ ...CHIP, position: 'absolute', left: `calc(${edge('left')} + 12px)`, bottom: `calc(${edge('bottom')} + ${CAN_SHAPE ? 212 : 16}px)` }}>
					<Ico name="qr-code" size={18} />{t('viewer.send.button')}
				</button>
			)}
			{sendOpen && project && <SendPanel room={sendRoom} project={project} look={{ focalMm, framing: engineRef.current?.sentFraming ?? null }} onClose={() => setSendOpen(false)} />}
		</div>
	);
}
