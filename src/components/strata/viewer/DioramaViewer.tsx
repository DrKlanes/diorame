// The diorama viewer (v3.31.15): a .dior to look into, not to draw on. The layers answer to the device's motion sensor
// (or to a finger where there is none); pinch and two fingers frame it, a slider changes the lens. Phones open it from
// the screen that tells them the editor is not for them; any device opens it with ?ver=1, and a scene by name with
// ?ver=<name> (constants/viewerScenes.ts). Its own lazy chunk, outside the editor: it reads no state and writes none (docs/mobile-parallax-investigacion.md, phase 1).
import { useEffect, useRef, useState } from 'react';
import { parseDior, stateOf, type DiorProject } from '../canvas/diorRender';
import { Ico } from '../../../design-system';
import { T } from '../../../design-system/tokens';
import logoImg from 'figma:asset/logo-symbol-ui.png';
import { useTranslation } from '../../../i18n';
import { flToMm, mmToFl } from '../../../utils/cinematic';
import { viewerLens } from '../../../utils/viewerLens';
import { NO_FX_PICK, type ViewerFxPick } from '../../../utils/viewerFx';
import { viewerSceneNameOf, viewerSceneOf } from '../../../constants/viewerScenes';
import { analytics } from '../../../analytics/analytics';
import { diorAccept } from '../../../utils/appleTouch';
import { createTiltInput, type TiltStatus } from '../../../utils/tiltInput';
import { createViewerEngine, VIEWER_DEFAULTS, VIEWER_FOCAL_MM, type ViewerEngine } from './viewerEngine';
import { createWakeKeeper } from './wakeKeeper';

const clampMm = (mm: number) => Math.max(VIEWER_FOCAL_MM.min, Math.min(VIEWER_FOCAL_MM.max, mm));
// The lens a drawing opens with (utils/viewerLens.ts), always inside the viewer's range: the slider used to show 100 mm
// for a 24 mm project while the scene was drawn at 24 (v3.31.27).
const lensOf = (project: DiorProject): number => {
	const s = stateOf(project);
	return mmToFl(clampMm(flToMm(viewerLens({ drawing: false, cinematicType: s.cinematicType, focalLength: s.focalLength }))));
};
const MAX_BYTES = 50 * 1024 * 1024;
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
	{ key: 'dof', icon: 'fx-dof', label: 'fx.lens.dof.tooltip' },
] as const;

type ErrorKey = 'viewer.error.open' | 'viewer.error.tooBig';

const CHIP: React.CSSProperties = {
	display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 44, padding: '0 16px', border: 0,
	borderRadius: 999, font: "600 14px 'Manrope', system-ui, sans-serif", color: '#fff', background: 'rgba(20,20,20,0.72)',
	backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)', cursor: 'pointer',
};
const ROUND: React.CSSProperties = { ...CHIP, width: 44, padding: 0 };
const SOLID: React.CSSProperties = { ...CHIP, color: '#111', background: '#fff' };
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
	// The drawing's own FX (utils/viewerFx.ts): on, unless the system asks for less motion. One switch, no panel.
	const [fx, setFx] = useState<ViewerFxPick>(NO_FX_PICK);
	const [fxOpen, setFxOpen] = useState(false);
	// The layer in focus, as chosen here (null: where the engine starts it).
	const [focus, setFocus] = useState<number | null>(null);
	const seenLoad = useRef(0);
	const iconsOnly = usePhoneUpright();

	useEffect(() => {
		let disposed = false;
		// Without a drawing of the editor's: the scene the address names (?ver=<name>), or the example.
		const shared = viewerSceneOf(window.location.search);
		analytics.viewerOpened(project ? 'editor' : viewerSceneNameOf(window.location.search) ?? 'example');
		const engine = createViewerEngine(canvasRef.current!, tilt, { ...VIEWER_DEFAULTS }, {
			onBaked: scene => {
				setReady(true);
				setDark(scene.dark);
				// A new drawing starts with its own FX (none for whoever asks the system for less motion); a bake at a new
				// framing keeps what was chosen.
				if (engine.loadCount !== seenLoad.current) {
					seenLoad.current = engine.loadCount;
					const own = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? NO_FX_PICK : engine.fxPick ?? NO_FX_PICK;
					setFx(own);
					setFocus(null);
					engine.setFxPick(own);
				}
				setFocalMm(mm => mm ?? clampMm(flToMm(scene.focalLength)));
			},
			onError: () => { setReady(true); setError('viewer.error.open'); },
			onFramed: setFramed,
			onMove: () => { if (tilt.reading.status === 'granted') wake.poke(); },
			onTap: () => setControls(c => !c),
			onDoubleTap: () => { engine.recalibrate(); engine.resetFraming(); },
		});
		engineRef.current = engine;
		if (project) engine.load(project, focalLength === null ? lensOf(project) : mmToFl(clampMm(flToMm(focalLength))), null);
		else fetch(shared.url)
			.then(res => { if (!res.ok) throw new Error(String(res.status)); return res.arrayBuffer(); })
			.then(parseDior)
			.then(project => {
				if (disposed || loads.current !== 0) return;
				const opens = shared.opens?.[window.innerWidth > window.innerHeight ? 'landscape' : 'portrait'];
				if (opens) engine.load(project, mmToFl(opens.focalMm), null, opens);
				else engine.load(project, lensOf(project), null);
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
		return () => {
			disposed = true;
			window.clearInterval(poll);
			document.removeEventListener('visibilitychange', onHide);
			tilt.stop();
			wake.release();
			engine.dispose();
			engineRef.current = null;
		};
	}, [tilt, wake]); // eslint-disable-line react-hooks/exhaustive-deps

	const openFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
		const file = e.target.files?.[0];
		e.target.value = '';
		if (!file) return;
		if (file.size > MAX_BYTES) { setError('viewer.error.tooBig'); return; }
		const mine = ++loads.current;
		setError(null);
		setReady(false);
		try {
			const project = await parseDior(await file.arrayBuffer());
			if (mine !== loads.current) return;
			setFocalMm(null);
			engineRef.current?.load(project, lensOf(project), null);
		} catch {
			if (mine !== loads.current) return;
			setReady(true);
			setError('viewer.error.open');
		}
	};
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
		const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
		window.addEventListener('keydown', onKey);
		return () => window.removeEventListener('keydown', onKey);
	}, [onClose]);

	const dofLayers = fxOpen && fx.dof ? engineRef.current?.dofLayers ?? [] : [];
	const toggleFx = (key: keyof ViewerFxPick) => { const next = { ...fx, [key]: !fx[key] }; setFx(next); engineRef.current?.setFxPick(next); };
	const anyFx = fx.grunge || fx.particles || fx.wiggle || fx.dof;
	const sensorOn = status === 'granted';
	const refused = status === 'denied' || status === 'nodata' || status === 'unsupported';
	const edge = (side: 'top' | 'bottom' | 'left' | 'right') => `max(${FRAME.width}px, env(safe-area-inset-${side}))`;
	return (
		<div style={{ position: 'fixed', inset: 0, zIndex: 10000, background: dark ? FRAME.dark : FRAME.light, transition: 'background 0.3s', overflow: 'hidden', touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none' }}>
		<div style={{ position: 'absolute', top: edge('top'), bottom: edge('bottom'), left: edge('left'), right: edge('right'), borderRadius: FRAME.radius, overflow: 'hidden', background: '#111' }}>
			<canvas ref={canvasRef} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', touchAction: 'none' }} />
			{/* A hairline where the window meets its frame: a dark scene still shows its edge */}
			<div aria-hidden style={{ position: 'absolute', inset: 0, borderRadius: FRAME.radius, boxShadow: `inset 0 0 0 1px ${dark ? FRAME.darkEdge : FRAME.lightEdge}`, pointerEvents: 'none' }} />
			<input ref={fileRef} type="file" accept={diorAccept()} style={{ display: 'none' }} onChange={openFile} />
			{!ready && (
				<div style={{ position: 'absolute', left: 0, right: 0, top: '46%', textAlign: 'center', pointerEvents: 'none' }}>
					<span style={{ ...CHIP, cursor: 'default' }}>{t('viewer.loading')}</span>
				</div>
			)}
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
							{/* Depth of field: which layer is in focus, from the back one to the front one */}
							{fx.dof && dofLayers.length > 1 && (
								<label style={{ ...CHIP, cursor: 'default', flexDirection: 'column', alignItems: 'stretch', gap: 2, padding: '8px 14px' }}>
									<span style={{ display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 12, fontWeight: 500 }}>
										<span style={{ opacity: 0.7 }}>{t('viewer.fx.focus.back')}</span><span>{t('viewer.fx.focus')}</span><span style={{ opacity: 0.7 }}>{t('viewer.fx.focus.front')}</span>
									</span>
									<input type="range" aria-label={t('viewer.fx.focus')} min={0} max={dofLayers.length - 1} step={1} value={Math.max(0, dofLayers.indexOf(focus ?? engineRef.current?.dofFocus ?? dofLayers[0]))}
										onChange={e => { const layer = dofLayers[Number(e.target.value)]; setFocus(layer); engineRef.current?.setDofFocus(layer); }} style={{ minWidth: 0, touchAction: 'pan-x' }} />
								</label>
							)}
						</div>
					)}
					{/* The fly: Diorame's mark, shown with the interface and gone with it (the same tap) */}
					<img src={logoImg} alt="" aria-hidden draggable={false} style={{ position: 'absolute', top: 20, left: '50%', transform: 'translateX(-50%)', height: 28, opacity: 0.85, pointerEvents: 'none' }} />
					<div style={{ position: 'absolute', left: 12, right: 12, bottom: 16, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, pointerEvents: 'none' }}>
						{!sensorOn && (
							<span style={{ font: "500 13px 'Manrope', system-ui, sans-serif", color: '#fff', textShadow: '0 1px 6px rgba(0,0,0,0.7)', textAlign: 'center' }}>
								{t(status === 'denied' ? 'viewer.motion.denied' : refused ? 'viewer.motion.nodata' : 'viewer.motion.hint')}
							</span>
						)}
						{focalMm !== null && (
							<label style={{ ...CHIP, width: '100%', maxWidth: 420, cursor: 'default', pointerEvents: 'auto' }}>
								<Ico name="ctrl-focal" size={18} />
								<input type="range" aria-label={t('viewer.focal')} min={Math.min(VIEWER_FOCAL_MM.min, focalMm)} max={Math.max(VIEWER_FOCAL_MM.max, focalMm)} step={1} value={focalMm} onChange={onFocal} style={{ flex: 1, minWidth: 0, touchAction: 'pan-x' }} />
								<span style={{ minWidth: 52, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{`${focalMm}mm`}</span>
							</label>
						)}
						<div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center', pointerEvents: 'auto' }}>
							{sensorOn ? (
								<>
									<button type="button" onClick={() => engineRef.current?.recalibrate()} style={SOLID}><Ico name="target" size={18} />{t('viewer.recalibrate')}</button>
									<button type="button" onClick={motionOff} style={CHIP}><Ico name="pause" size={18} />{t('viewer.motion.off')}</button>
								</>
							) : status !== 'nodata' && status !== 'unsupported' && (
								<button type="button" onClick={motionOn} style={{ ...SOLID, position: 'relative' }}>
									<Ico name="play" size={18} />{t(status === 'denied' ? 'viewer.motion.retry' : 'viewer.motion.enable')}
									{/* «Here I am» (v3.31.37): a stroke in the brand's purple runs round the button twice when it appears, then goes (globals.css). */}
									<svg aria-hidden="true" className="viewer-motion-trace" style={{ position: 'absolute', inset: -3, width: 'calc(100% + 6px)', height: 'calc(100% + 6px)', overflow: 'visible', pointerEvents: 'none' }}>
										<rect x="1" y="1" width="100%" height="100%" rx="23" pathLength={1} fill="none" stroke={T.purple} strokeWidth={2} strokeLinecap="round" style={{ width: 'calc(100% - 2px)', height: 'calc(100% - 2px)' }} />
									</svg>
								</button>
							)}
						</div>
					</div>
				</>
			)}
		</div>
		</div>
	);
}
