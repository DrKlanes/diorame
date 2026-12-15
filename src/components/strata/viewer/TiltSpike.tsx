// Phone viewer spike (v3.31.6): the page behind ?tilt=1. Not a product screen: an instrument to answer, on a real phone,
// whether tilting it feels like looking into a box (docs/mobile-parallax-investigacion.md §12, phase 0). It mounts
// outside the editor (no StrataProvider: it never touches the autosave), bakes the example scene and moves it with the
// motion sensor, or with a drag where there is none. Every knob comes from the URL; the HUD shows what to report back.
import { useEffect, useRef, useState } from 'react';
import { parseDior } from '../canvas/diorRender';
import { flToMm, mmToFl } from '../../../utils/cinematic';
import { createViewerEngine, VIEWER_DEFAULTS, type ViewerEngine } from './viewerEngine';
import { createTiltInput, type TiltStatus } from '../../../utils/tiltInput';
import { tiltReport, type TiltSample } from './tiltRecorder';
import { APP_VERSION } from '../../../constants/version';

const EXAMPLE = '/examples/diorame_onboarding.dior';
const RECORD_SECONDS = 8;

function readKnobs() {
	const q = new URLSearchParams(window.location.search);
	const num = (name: string, fallback: number) => {
		const raw = q.get(name);
		const v = raw === null || raw === '' ? NaN : Number(raw);
		return Number.isFinite(v) ? v : fallback;
	};
	return {
		p: num('p', 0.16), conv: num('conv', 0.7), ang: num('ang', 14), rng: Math.max(1, num('rng', 2)),
		lock: num('lock', 1) === 1,
		mc: num('mc', 1), beta: num('beta', 0.02), ret: num('ret', 6),
		dpr: num('dpr', 2), shadow: num('shadow', 0) === 1, fog: num('fog', 0),
		cover: num('cover', 1) === 1, zoom: num('zoom', 1),
		dark: q.get('dark') === null ? null : q.get('dark') === '1',
		ix: num('ix', 0) === 1, iy: num('iy', 0) === 1, turn: num('turn', 0),
		hud: num('hud', 1) === 1,
		z: num('z', 0), cx: num('cx', 0.5), cy: num('cy', 0.5),
		fl: num('fl', 0), flmin: Math.max(24, Math.min(300, num('flmin', 100))), flmax: Math.max(300, Math.min(2000, num('flmax', 600))),
	};
}

const STATUS_TEXT: Readonly<Record<TiltStatus, string>> = {
	idle: 'sin pedir', asking: 'pidiendo…', granted: 'concedido', denied: 'DENEGADO',
	nodata: 'sin datos (¿sin sensor?)', unsupported: 'no existe en este navegador',
};

const f1 = (v: number | null) => v === null ? '—' : v.toFixed(1);
const f2 = (v: number) => v.toFixed(2);

export default function TiltSpike() {
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const hudRef = useRef<HTMLPreElement>(null);
	const [knobs] = useState(readKnobs);
	const [tilt] = useState(() => createTiltInput({
		maxAngle: knobs.ang, range: knobs.rng, minCutoff: knobs.mc, beta: knobs.beta, returnSeconds: knobs.ret,
		invertX: knobs.ix, invertY: knobs.iy, screenTurn: knobs.turn,
	}));
	const [status, setStatus] = useState<TiltStatus>('idle');
	const [error, setError] = useState<string | null>(null);
	const [recording, setRecording] = useState(false);
	const [report, setReport] = useState<string | null>(null);
	const dotRef = useRef<HTMLDivElement>(null);
	const [focalMm, setFocalMm] = useState<number | null>(null);
	const engineRef = useRef<ViewerEngine | null>(null);
	const [framed, setFramed] = useState(false);

	useEffect(() => {
		const canvas = canvasRef.current!;
		let disposed = false, hudAt = 0, raf = 0;
		const engine = createViewerEngine(canvas, tilt, {
			amplitude: knobs.p, convergence: knobs.conv, reach: knobs.rng, cover: knobs.cover, zoom: knobs.zoom,
			shadow: knobs.shadow, fog: knobs.fog, maxDpr: knobs.dpr, maxZoom: VIEWER_DEFAULTS.maxZoom,
		}, {
			onBaked: scene => setFocalMm(mm => mm ?? flToMm(scene.focalLength)),
			onError: setError,
			onFramed: setFramed,
			onDoubleTap: () => engine.recalibrate(),
		});
		engineRef.current = engine;
		engine.setDark(knobs.dark);
		fetch(EXAMPLE)
			.then(res => { if (!res.ok) throw new Error(`HTTP ${res.status}`); return res.arrayBuffer(); })
			.then(parseDior)
			.then(project => { if (!disposed) engine.load(project, knobs.fl > 0 ? mmToFl(knobs.fl) : null, knobs.dark, knobs.z > 0 ? { zoom: knobs.z, x: knobs.cx, y: knobs.cy } : null); })
			.catch(e => { if (!disposed) setError(e instanceof Error ? e.message : String(e)); });

		const tick = (now: number) => {
			raf = requestAnimationFrame(tick);
			const r = tilt.reading, st = engine.stats, R = knobs.rng, scene = engine.scene, v = engine.view;
			if (dotRef.current) dotRef.current.style.transform = `translate(${(st.eyeX / R * 24).toFixed(1)}px, ${(st.eyeY / R * 24).toFixed(1)}px)`;
			if (!hudRef.current || now - hudAt <= 250) return;
			hudAt = now;
			setStatus(r.status);
			hudRef.current.textContent = [
				`v${APP_VERSION}   fps ${st.fps.toFixed(0)}   peor hueco ${st.worstGap.toFixed(0)} ms`,
				`dibujo ${st.drawMs.toFixed(1)} ms (máx ${st.drawMsMax.toFixed(1)})   dibujados ${st.draws}`,
				scene ? `horneado ${scene.seconds.toFixed(2)} s   capas ${scene.layers.length}   ${(scene.bytes / 1048576).toFixed(0)} + ${((engine.whole?.bytes ?? 0) / 1048576).toFixed(0)} MB` : 'horneando…',
				`lienzo ${canvas.width}×${canvas.height}   dpr ${(canvas.width / Math.max(1, canvas.clientWidth)).toFixed(2)}`,
				`permiso: ${STATUS_TEXT[r.status]}   sensor ${r.hz.toFixed(0)} Hz`,
				`alpha ${f1(r.alpha)}  beta ${f1(r.beta)}  gamma ${f1(r.gamma)}`,
				`crudo ${f1(r.rawX)}° ${f1(r.rawY)}°   ojo ${f2(st.eyeX)} ${f2(st.eyeY)}`,
				`pantalla ${r.screenAngle}° ${window.screen.orientation?.type ?? '—'}   win ${(window as Window & { orientation?: number }).orientation ?? '—'}   ejes +${tilt.config.screenTurn}°`,
				`GIROS ${st.turns}   REHORNEADOS ${Math.max(0, st.bakes - 1)}   RECENTRADOS ${r.recentres}`,
				`p ${knobs.p} conv ${knobs.conv} ang ${knobs.ang} rng ${knobs.rng}   ${document.fullscreenElement ? 'pantalla completa' : 'ventana'}`,
				`mc ${knobs.mc} beta ${knobs.beta} ret ${knobs.ret}   zoom ${v.zoom.toFixed(2)} pan ${v.x.toFixed(0)},${v.y.toFixed(0)}`,
				(o => `abre: z=${o.zoom.toFixed(2)}&cx=${o.x.toFixed(3)}&cy=${o.y.toFixed(3)}`)(engine.framing),
			].join('\n');
			st.worstGap = 0;
		};
		raf = requestAnimationFrame(tick);
		return () => {
			disposed = true;
			cancelAnimationFrame(raf);
			tilt.stop();
			engine.dispose();
			engineRef.current = null;
		};
		// The page lives as long as the tab: knobs and the sensor never change.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	const resetFraming = () => engineRef.current?.resetFraming();

	const activate = () => {
		// First statement of the tap: iOS only shows its dialog from here.
		void tilt.request().then(setStatus);
		// Tilting far makes Android turn the screen, which re-lays the scene mid-gesture. Chrome only locks the
		// orientation in full screen; where either is missing (iPhone) the page stays as it is.
		// Not on iPhone / iPad: Safari cannot lock the orientation, and going full screen there hid the permission
		// dialog (the request stayed pending until leaving full screen; Moisés' iPad, v3.31.8).
		const type = window.screen.orientation?.type;
		const lockTo = (window.screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> })?.lock;
		const apple = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
		if (knobs.lock && !apple && type && typeof lockTo === 'function' && !document.fullscreenElement) {
			document.documentElement.requestFullscreen?.()
				.then(() => lockTo.call(window.screen.orientation, type))
				.catch(() => undefined);
		}
	};

	const record = () => {
		const samples: TiltSample[] = [];
		const r = tilt.reading;
		tilt.onSample = t => { samples.push([t, r.alpha ?? 0, r.beta ?? 0, r.gamma ?? 0, r.rawX, r.rawY, r.eyeX, r.eyeY, r.screenAngle]); };
		setRecording(true);
		window.setTimeout(() => {
			tilt.onSample = null;
			setRecording(false);
			const k = knobs;
			setReport(tiltReport(samples, `diorame tilt v${APP_VERSION} · p ${k.p} conv ${k.conv} ang ${k.ang} rng ${k.rng} mc ${k.mc} beta ${k.beta} ret ${k.ret} · turn ${tilt.config.screenTurn} · recentres ${r.recentres} · ${window.innerWidth}x${window.innerHeight} · ${document.fullscreenElement ? 'fullscreen' : 'window'}`));
		}, RECORD_SECONDS * 1000);
	};
	const onFocal = (e: React.ChangeEvent<HTMLInputElement>) => { const mm = Number(e.target.value); setFocalMm(mm); engineRef.current?.setFocal(mmToFl(mm)); };
	const recalibrate = () => engineRef.current?.recalibrate();
	const [, setTurnShown] = useState(0);
	const turnAxes = () => { tilt.config.screenTurn = (tilt.config.screenTurn + 90) % 360; tilt.recentre(); setTurnShown(tilt.config.screenTurn); };
	const copyReport = () => { if (report) void navigator.clipboard?.writeText(report).catch(() => undefined); };
	const shareReport = () => { if (report) void navigator.share?.({ text: report }).catch(() => undefined); };

	const sensorOn = status === 'granted';
	const pill = { padding: '10px 16px', border: 0, borderRadius: 999, font: '600 14px system-ui, sans-serif', color: '#111', background: '#fff' } as const;
	return (
		<div style={{ position: 'fixed', inset: 0, background: '#111', overflow: 'hidden', touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none' }}>
			<canvas
				ref={canvasRef}
				style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', touchAction: 'none' }}
			/>
			{knobs.hud && (
				<pre ref={hudRef} style={{
					position: 'absolute', left: 'max(8px, env(safe-area-inset-left))', top: 'max(8px, env(safe-area-inset-top))', margin: 0,
					padding: '6px 8px', font: '11px/1.35 ui-monospace, Menlo, Consolas, monospace', color: '#fff',
					background: 'rgba(0,0,0,0.62)', borderRadius: 6, pointerEvents: 'none', whiteSpace: 'pre',
				}} />
			)}
			{knobs.hud && (
				<div style={{ position: 'absolute', right: 'max(8px, env(safe-area-inset-right))', top: 'max(8px, env(safe-area-inset-top))', width: 56, height: 56, borderRadius: 6, background: 'rgba(0,0,0,0.62)', pointerEvents: 'none' }}>
					<div style={{ position: 'absolute', left: 27, top: 0, width: 1, height: 56, background: 'rgba(255,255,255,0.3)' }} />
					<div style={{ position: 'absolute', top: 27, left: 0, height: 1, width: 56, background: 'rgba(255,255,255,0.3)' }} />
					<div ref={dotRef} style={{ position: 'absolute', left: 24, top: 24, width: 8, height: 8, borderRadius: 4, background: '#fff' }} />
				</div>
			)}
			{sensorOn && !report && (
				<div style={{ position: 'absolute', left: 0, right: 0, bottom: 'max(16px, env(safe-area-inset-bottom))', display: 'flex', justifyContent: 'center', gap: 8, flexWrap: 'wrap', padding: '0 8px' }}>
					<button type="button" onClick={recalibrate} style={pill}>Recalibrar</button>
					{knobs.hud && <button type="button" onClick={turnAxes} style={{ ...pill, opacity: 0.8 }}>{`Ejes +90° (${tilt.config.screenTurn}°)`}</button>}
					{knobs.hud && (
						<button type="button" onClick={record} disabled={recording} style={{ ...pill, opacity: recording ? 0.6 : 0.8, background: recording ? '#ff5a4d' : '#fff' }}>
							{recording ? 'Grabando… mueve' : `Grabar ${RECORD_SECONDS} s`}
						</button>
					)}
				</div>
			)}
			{report && (
				<div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', gap: 8, padding: 'max(12px, env(safe-area-inset-top)) 12px max(12px, env(safe-area-inset-bottom))', background: 'rgba(0,0,0,0.85)' }}>
					<div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
						<button type="button" onClick={copyReport} style={pill}>Copiar</button>
						{typeof navigator.share === 'function' && <button type="button" onClick={shareReport} style={pill}>Compartir</button>}
						<button type="button" onClick={() => setReport(null)} style={pill}>Cerrar</button>
					</div>
					<textarea readOnly value={report} style={{ flex: 1, font: '10px/1.3 ui-monospace, Menlo, Consolas, monospace', color: '#fff', background: '#111', border: 0, borderRadius: 6, padding: 8, userSelect: 'text', WebkitUserSelect: 'text' }} />
				</div>
			)}
			{focalMm !== null && !report && (
				<label style={{ position: 'absolute', left: 16, right: 16, bottom: 'calc(max(16px, env(safe-area-inset-bottom)) + 64px)', display: 'flex', alignItems: 'center', gap: 10, padding: '6px 12px', borderRadius: 999, background: 'rgba(0,0,0,0.62)', color: '#fff', font: '12px ui-monospace, Menlo, Consolas, monospace' }}>
					<span style={{ minWidth: 92 }}>{`focal ${focalMm}mm`}</span>
					<input type="range" min={Math.min(knobs.flmin, focalMm)} max={Math.max(knobs.flmax, focalMm)} step={1} value={focalMm} onChange={onFocal} style={{ flex: 1, touchAction: 'pan-x' }} />
				</label>
			)}
			{framed && !report && (
				<button type="button" onClick={resetFraming} style={{ ...pill, position: 'absolute', right: 'max(8px, env(safe-area-inset-right))', top: 'calc(max(8px, env(safe-area-inset-top)) + 64px)', opacity: 0.85 }}>
					Encuadre 1:1
				</button>
			)}
			{error && (
				<div style={{ position: 'absolute', left: 12, right: 12, top: '45%', padding: 12, color: '#fff', background: '#a00', borderRadius: 8, font: '14px system-ui, sans-serif' }}>
					{error}
				</div>
			)}
			{!sensorOn && (
				<button
					type="button" onClick={activate}
					style={{
						position: 'absolute', left: '50%', bottom: 'max(24px, env(safe-area-inset-bottom))', transform: 'translateX(-50%)',
						padding: '14px 22px', border: 0, borderRadius: 999, font: '600 16px system-ui, sans-serif',
						color: '#111', background: '#fff', boxShadow: '0 4px 18px rgba(0,0,0,0.35)',
					}}
				>
					{status === 'idle' ? 'Activar movimiento' : `Movimiento: ${STATUS_TEXT[status]} · reintentar`}
				</button>
			)}
		</div>
	);
}
