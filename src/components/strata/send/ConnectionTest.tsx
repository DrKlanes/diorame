// «Enviar al móvil», the connection test (v3.31.44): the page behind ?conexion=1. Not a product screen: an instrument
// to answer, on real devices and real networks, how often a computer and a phone find each other through public relays
// and how fast a file crosses (docs/mobile-parallax-investigacion.md §15). Outside the editor (no StrataProvider: it
// never touches the autosave). Without a room after the # it is the computer: it makes one and shows it as a QR code;
// with one, it is the phone that scanned it, and starts with a tap (the screen lock is asked for inside a gesture).
// Literal text on purpose (exempt in i18nParity.test.ts).
import { useEffect, useMemo, useRef, useState } from 'react';
import { encode } from 'uqr';
import { APP_VERSION } from '../../../constants/version';
import { agentOf, newSendRoom, roomFromHash, rowLine, sendLinkUrl, sendReport, sendSummary, SEND_PLAN, type SendInfo } from '../../../utils/sendLink';
import { runReceiver, runSender, type RunState } from './connectionRun';
import { createWakeKeeper } from '../viewer/wakeKeeper';
import { platform } from '../../../platform';

// `connection.type` (wifi, cellular…) exists on Android only; `effectiveType` is a speed class, not the network.
function deviceInfo(): SendInfo {
	const type = (navigator as Navigator & { connection?: { type?: string } }).connection?.type;
	// An iPad says it is a Mac; a Mac has no touch screen.
	const agent = agentOf(navigator.userAgent).replace(/^Mac/, navigator.maxTouchPoints > 1 ? 'iPad' : 'Mac');
	return { agent, network: type && type !== 'unknown' ? type : null, version: APP_VERSION };
}
/** Trystero 0.27 needs it: Safari / iOS 17.4, Chrome 119, Firefox 121. */
const SUPPORTED = typeof (Promise as { withResolvers?: unknown }).withResolvers === 'function' && typeof RTCPeerConnection === 'function';

function qrPath(text: string) {
	const { size, data } = encode(text, { ecc: 'M', border: 3 });
	let d = '';
	for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (data[y][x]) d += `M${x} ${y}h1v1h-1z`;
	return { size, d };
}

const NETWORKS = ['wifi', 'datos móviles'] as const;
const mono = '12px/1.45 ui-monospace, Menlo, Consolas, monospace';
const pill = { padding: '10px 16px', border: 0, borderRadius: 999, font: '600 14px system-ui, sans-serif', color: '#111', background: '#fff', cursor: 'pointer' } as const;

function statusText(state: RunState | null, phone: boolean): string {
	if (!SUPPORTED) return 'Este navegador es demasiado antiguo para la prueba: hace falta iOS 17.4, Chrome 119 o Firefox 121.';
	if (!state) return phone ? 'Listo. Pulsa «Empezar».' : 'Preparando…';
	switch (state.phase) {
		case 'waiting': return 'Esperando al móvil: escanea el código con su cámara.';
		case 'connecting': return phone ? `Buscando el ordenador (${state.strategy ?? '…'})…` : 'El móvil ha entrado. Midiendo la conexión…';
		case 'transfer': return `${phone ? 'Recibiendo' : 'Enviando'} el archivo de prueba…`;
		case 'plan': return `Reencuentro ${state.n} de ${SEND_PLAN.length} (${state.strategy})…`;
		case 'done': return phone ? 'Hecho. El informe está en el ordenador.' : 'Prueba terminada. Copia el informe.';
		case 'lost': return 'Se perdieron y no volvieron a encontrarse. El informe vale igual: cópialo.';
		case 'failed': return state.note ? `Algo se ha roto: ${state.note}`
			: 'No he encontrado el ordenador. Comprueba que su página sigue abierta y escanea el código otra vez.';
	}
}

export default function ConnectionTest() {
	const joined = useMemo(() => roomFromHash(window.location.hash), []);
	const [made, setMade] = useState(() => (joined ? '' : newSendRoom()));
	const [state, setState] = useState<RunState | null>(null);
	const [network, setNetwork] = useState<string | null>(null);
	const [copied, setCopied] = useState(false);
	const info = useMemo(deviceInfo, []);
	const phone = joined !== null, room = joined ?? made;
	// The computer starts on its own; the phone, with a tap.
	const [started, setStarted] = useState(!phone);
	const wake = useRef<ReturnType<typeof createWakeKeeper> | null>(null);
	wake.current ??= createWakeKeeper();

	useEffect(() => {
		setState(null);
		setCopied(false);
		if (!started || !SUPPORTED) return;
		const keeper = wake.current!;
		const onState = (next: RunState) => { keeper.poke(); setState(next); };
		const stop = phone ? runReceiver(room, info, onState) : runSender(room, onState);
		return () => { stop(); keeper.release(); };
	}, [room, phone, info, started]);

	// A second code scanned into a tab that still has the first run: the same page with another room. Start over.
	useEffect(() => {
		const restart = () => window.location.reload();
		window.addEventListener('hashchange', restart);
		return () => window.removeEventListener('hashchange', restart);
	}, []);

	const link = useMemo(() => { const page = platform.publicPage(); return sendLinkUrl(page.origin, page.pathname, room); }, [room]);
	const qr = useMemo(() => (phone ? null : qrPath(link)), [phone, link]);
	const over = state?.phase === 'done' || state?.phase === 'lost' || state?.phase === 'failed';
	const report = state && sendReport({
		version: APP_VERSION,
		label: `móvil en ${network ?? state.theirInfo?.network ?? (phone ? info.network : null) ?? 'red sin indicar'}`,
		status: state.phase + (state.note ? ` (${state.note})` : ''),
		here: { name: phone ? 'Móvil' : 'Ordenador', host: !phone, info, rows: state.mine },
		there: phone ? null : { name: 'Móvil', info: state.theirInfo, rows: state.theirs },
		transfer: state.transfer,
	});
	const copy = () => {
		if (report) void navigator.clipboard?.writeText(report).then(() => setCopied(true), () => undefined);
	};

	return (
		<div style={{ position: 'fixed', inset: 0, overflow: 'auto', background: '#111', color: '#fff', font: '15px/1.45 system-ui, sans-serif' }}>
			<div style={{ maxWidth: 560, margin: '0 auto', padding: 'max(20px, env(safe-area-inset-top)) 16px max(24px, env(safe-area-inset-bottom))', display: 'flex', flexDirection: 'column', gap: 16 }}>
				<div>
					<div style={{ font: '700 18px system-ui, sans-serif' }}>Enviar al móvil · prueba de conexión</div>
					<div style={{ opacity: 0.6, fontSize: 13 }}>{`Diorame ${APP_VERSION} · ${phone ? 'este es el móvil' : 'este es el ordenador'} · ${info.agent}`}</div>
				</div>

				{!phone && qr && state?.phase === 'waiting' && (
					<>
						<svg viewBox={`0 0 ${qr.size} ${qr.size}`} shapeRendering="crispEdges" role="img" aria-label="Código QR de la prueba" style={{ width: 'min(100%, 300px)', background: '#fff', borderRadius: 8, alignSelf: 'center' }}>
							<path d={qr.d} fill="#000" />
						</svg>
						<div style={{ opacity: 0.75, fontSize: 13 }}>
							Deja esta página abierta y a la vista. En el móvil, pulsa «Empezar»: la prueba dura uno o dos minutos y va sola.
							Los dos equipos se buscan a través de relés públicos y luego hablan directamente entre sí; no se envía ningún dibujo, solo un archivo de relleno.
						</div>
						<input readOnly value={link} onFocus={e => e.currentTarget.select()} aria-label="Enlace de la prueba" style={{ font: mono, color: '#fff', background: '#222', border: 0, borderRadius: 6, padding: 8 }} />
					</>
				)}

				{!phone && (
					<div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
						<span style={{ opacity: 0.75 }}>El móvil está en:</span>
						{NETWORKS.map(n => (
							<button key={n} type="button" aria-pressed={network === n} onClick={() => setNetwork(n)} style={{ ...pill, padding: '6px 14px', background: network === n ? '#ffd84d' : '#fff' }}>{n}</button>
						))}
					</div>
				)}

				<div style={{ display: 'flex', gap: 8, padding: 12, borderRadius: 8, background: over || !SUPPORTED ? (state?.phase === 'done' ? '#14532d' : '#7f1d1d') : '#222', fontWeight: 600 }}>
					<span role="status">{statusText(state, phone)}</span>
					{state?.phase === 'transfer' && state.progress !== null && <span aria-hidden="true">{`${Math.round(state.progress * 100)} %`}</span>}
				</div>
				{phone && !started && SUPPORTED && (
					<button type="button" onClick={() => { wake.current?.poke(); setStarted(true); }} style={{ ...pill, alignSelf: 'flex-start', padding: '14px 28px', fontSize: 16 }}>Empezar</button>
				)}
				{phone && started && !over && <div style={{ opacity: 0.75, fontSize: 13 }}>No cierres esta página ni cambies de aplicación hasta que termine.</div>}

				{state && state.mine.length > 0 && (
					<pre style={{ margin: 0, font: mono, whiteSpace: 'pre-wrap', opacity: 0.85 }}>
						{[
							...sendSummary(state.mine).filter(s => s.tried > 0).map(s => `${s.strategy}: ${s.met}/${s.tried} conectan`),
							...state.mine.map((r, i) => rowLine(r, { host: !phone, pending: !over && (i === state.mine.length - 1 || state.phase === 'waiting') })),
						].join('\n')}
					</pre>
				)}

				{over && report && (
					<>
						<div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
							<button type="button" onClick={copy} style={pill}>{copied ? 'Copiado' : 'Copiar informe'}</button>
							{!phone && <button type="button" onClick={() => setMade(newSendRoom())} style={{ ...pill, opacity: 0.85 }}>Otra pasada (código nuevo)</button>}
						</div>
						<textarea readOnly value={report} rows={12} aria-label="Informe de la prueba" style={{ font: mono, color: '#fff', background: '#222', border: 0, borderRadius: 6, padding: 8, resize: 'vertical' }} />
					</>
				)}
			</div>
		</div>
	);
}
