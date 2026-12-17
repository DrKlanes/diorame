// «Enviar al móvil» (v3.31.49), the computer's side: a QR code over the diorama viewer. The phone that scans it opens the
// viewer's page, the two meet in a room only the code names (send/sendRoom.ts) and the drawing crosses directly,
// compressed (utils/sendDior.ts). The code is good for as long as this panel is open, for as many devices as scan it.
// v3.31.52: the same address as a link, to pass it in a chat: shared from a touch screen, copied elsewhere.
import { useEffect, useRef, useState } from 'react';
import { Ico } from '../../../design-system';
import { T } from '../../../design-system/tokens';
import { useTranslation } from '../../../i18n';
import { handOverLink } from '../../../utils/handOverLink';
import { TOUCH_FIRST } from '../../../hooks/useIsMobile';
import { packDior, receiveLinkUrl, SEND_SUPPORTED, type Parcel } from '../../../utils/sendDior';
import type { SentLook } from '../../../utils/viewerFraming';
import { offerDior, type OfferState } from './sendRoom';
import { QrCode } from './QrCode';
import { TransferBar } from './TransferBar';
import { createWakeKeeper } from '../viewer/wakeKeeper';
import { CARD, CARD_ROOM, RAISED, ROUND, SMALL } from '../viewer/viewerStyles';

const REST = { waiting: 'viewer.send.waiting', offline: 'viewer.send.offline', sent: 'viewer.send.sent', failed: 'viewer.send.failed' } as const;

/** `project`: the drawing as the viewer shows it. `look`: the lens and the framing it is being looked at with, for the phone to open on.
 *  `room`: the viewer's, one for as long as it is open (v3.31.55): the panel closed and opened again gives the same link. */
export default function SendPanel({ room, project, look, onClose }: { room: string; project: unknown; look: SentLook; onClose: () => void }) {
	const { t, language } = useTranslation();
	const [parcel, setParcel] = useState<Parcel | 'tooBig' | null>(null);
	const [state, setState] = useState<OfferState>({ phase: 'waiting' });

	// Packed once, as it was when the panel opened.
	useEffect(() => {
		if (!SEND_SUPPORTED) return;
		let gone = false;
		void packDior(project, look).then(packed => { if (!gone) setParcel(packed); });
		return () => { gone = true; };
	}, []); // eslint-disable-line react-hooks/exhaustive-deps
	const ready = parcel !== null && parcel !== 'tooBig' ? parcel : null;
	useEffect(() => (ready ? offerDior(room, ready, setState) : undefined), [room, ready]);

	// A tablet can be the one that sends: its screen must not go to sleep with the code up (v3.31.50).
	const [wake] = useState(createWakeKeeper);
	useEffect(() => {
		if (!ready) return;
		wake.poke();
		const awake = window.setInterval(wake.poke, 20_000);
		return () => { window.clearInterval(awake); wake.release(); };
	}, [ready, wake]);
	const closeRef = useRef<HTMLButtonElement>(null);
	useEffect(() => { closeRef.current?.focus(); }, []);

	const link = receiveLinkUrl(window.location.origin, window.location.pathname, room);
	const [touch] = useState(() => window.matchMedia(TOUCH_FIRST).matches);
	const canShare = touch && typeof navigator.share === 'function';
	const [handed, setHanded] = useState<'copied' | 'failed' | null>(null);
	useEffect(() => {
		if (handed !== 'copied') return;
		const back = window.setTimeout(() => setHanded(null), 2500);
		return () => window.clearTimeout(back);
	}, [handed]);
	const handOver = async () => {
		const how = await handOverLink({ url: link, text: t('viewer.send.shareText') }, canShare);
		setHanded(how === 'copied' || how === 'failed' ? how : null);
	};

	const sending = state.phase === 'sending' ? state.progress : null;
	const line = !SEND_SUPPORTED ? t('viewer.send.unsupported')
		: parcel === null ? t('viewer.send.preparing')
		: parcel === 'tooBig' ? t('viewer.send.tooBig')
		: state.phase === 'sending' ? t('viewer.send.sending')
		: t(REST[state.phase]);
	// A press outside closes it, but not half-way through a transfer: that would cut it.
	return (
		<div role="dialog" aria-modal="true" aria-label={t('viewer.send.button')} onPointerDown={e => { if (e.target === e.currentTarget && sending === null) onClose(); }}
			style={{ ...CARD_ROOM, zIndex: 2, background: T.viewer.backdrop }}>
			<div style={CARD}>
				<div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
					<strong style={{ flex: 1, fontSize: 17 }}>{t('viewer.send.button')}</strong>
					<button ref={closeRef} type="button" aria-label={t('viewer.close')} title={t('viewer.close')} onClick={onClose} style={ROUND}><Ico name="x" size={20} /></button>
				</div>
				{ready && <QrCode text={link} label={t('viewer.send.qrAlt')} />}
				<p role="status" style={{ margin: 0, fontWeight: 600 }}>{line}</p>
				{sending !== null && <TransferBar progress={sending} label={line} />}
				{ready && (
					<button type="button" onClick={() => void handOver()} style={RAISED}>
						<Ico name={handed === 'copied' ? 'check' : 'duplicate'} size={18} />
						<span aria-live="polite">{t(handed === 'copied' ? 'viewer.send.copied' : canShare ? 'viewer.send.share' : 'viewer.send.copy')}</span>
					</button>
				)}
				{handed === 'failed' && <p role="alert" style={SMALL}>{t('viewer.send.copyFailed')}</p>}
				{/* A tablet that sends drops the connection once the page is not in front: at once on iOS, soon on Android */}
				{ready && <p style={SMALL}>{t(touch ? 'viewer.send.stay' : 'viewer.send.whileOpen')}</p>}
				{ready && <p style={SMALL}>{t('viewer.send.size', { size: (ready.meta.bytes / 1048576).toLocaleString(language, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) })}</p>}
				<p style={SMALL}>{t('viewer.send.private')}</p>
				<p style={SMALL}>{t('viewer.send.planB')}</p>
			</div>
		</div>
	);
}
