// «Enviar al móvil» (v3.31.49), the computer's side: a QR code over the diorama viewer. The phone that scans it opens the
// viewer's page, the two meet in a room only the code names (send/sendRoom.ts) and the drawing crosses directly,
// compressed (utils/sendDior.ts). The code is good for as long as this panel is open, for as many devices as scan it.
import { useEffect, useMemo, useState } from 'react';
import { encode } from 'uqr';
import { Ico } from '../../../design-system';
import { useTranslation } from '../../../i18n';
import { newSendRoom } from '../../../utils/sendLink';
import { packDior, receiveLinkUrl, SEND_SUPPORTED, type Parcel } from '../../../utils/sendDior';
import { offerDior, type OfferState } from './sendRoom';
import { CARD, ROUND } from '../viewer/viewerStyles';

function qrPath(text: string) {
	const { size, data } = encode(text, { ecc: 'M', border: 3 });
	let d = '';
	for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (data[y][x]) d += `M${x} ${y}h1v1h-1z`;
	return { size, d };
}

const REST = { waiting: 'viewer.send.waiting', offline: 'viewer.send.offline', sent: 'viewer.send.sent', failed: 'viewer.send.failed' } as const;
const SMALL = { margin: 0, fontSize: 12.5, opacity: 0.72 } as const;

/** `project`: the drawing as the viewer shows it. `focalMm`: the lens it is being looked through, for the phone to open on. */
export default function SendPanel({ project, focalMm, onClose }: { project: unknown; focalMm: number | null; onClose: () => void }) {
	const { t, language } = useTranslation();
	const [room] = useState(() => newSendRoom());
	const [parcel, setParcel] = useState<Parcel | 'tooBig' | null>(null);
	const [state, setState] = useState<OfferState>({ phase: 'waiting' });

	// Packed once, as it was when the panel opened.
	useEffect(() => {
		if (!SEND_SUPPORTED) return;
		let gone = false;
		void packDior(project, focalMm).then(packed => { if (!gone) setParcel(packed); });
		return () => { gone = true; };
	}, []); // eslint-disable-line react-hooks/exhaustive-deps
	const ready = parcel !== null && parcel !== 'tooBig' ? parcel : null;
	useEffect(() => (ready ? offerDior(room, ready, setState) : undefined), [room, ready]);

	const qr = useMemo(() => (ready ? qrPath(receiveLinkUrl(window.location.origin, window.location.pathname, room)) : null), [ready, room]);
	const sending = state.phase === 'sending' ? state.progress : null;
	const line = !SEND_SUPPORTED ? t('viewer.send.unsupported')
		: parcel === null ? t('viewer.send.preparing')
		: parcel === 'tooBig' ? t('viewer.send.tooBig')
		: state.phase === 'sending' ? t('viewer.send.sending', { percent: Math.round(state.progress * 100) })
		: t(REST[state.phase]);
	return (
		<div role="dialog" aria-modal="true" aria-label={t('viewer.send.button')} onPointerDown={e => { if (e.target === e.currentTarget) onClose(); }}
			style={{ position: 'absolute', inset: 0, zIndex: 2, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, background: 'rgba(0,0,0,0.5)', overflow: 'auto' }}>
			<div style={CARD}>
				<div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
					<strong style={{ flex: 1, fontSize: 17 }}>{t('viewer.send.button')}</strong>
					<button type="button" aria-label={t('viewer.close')} title={t('viewer.close')} onClick={onClose} style={ROUND}><Ico name="x" size={20} /></button>
				</div>
				{qr && (
					<svg role="img" aria-label={t('viewer.send.qrAlt')} viewBox={`0 0 ${qr.size} ${qr.size}`} shapeRendering="crispEdges" style={{ alignSelf: 'center', width: '100%', maxWidth: 240, borderRadius: 12, background: '#fff' }}>
						<path d={qr.d} fill="#000" />
					</svg>
				)}
				<p role="status" style={{ margin: 0, fontWeight: 600 }}>{line}</p>
				{sending !== null && (
					<div aria-hidden style={{ height: 6, borderRadius: 3, background: 'rgba(255,255,255,0.2)', overflow: 'hidden' }}>
						<div style={{ width: `${Math.round(sending * 100)}%`, height: '100%', background: '#fff' }} />
					</div>
				)}
				{ready && <p style={SMALL}>{t('viewer.send.size', { size: (ready.meta.bytes / 1048576).toLocaleString(language, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) })}</p>}
				<p style={SMALL}>{t('viewer.send.private')}</p>
				<p style={SMALL}>{t('viewer.send.planB')}</p>
			</div>
		</div>
	);
}
