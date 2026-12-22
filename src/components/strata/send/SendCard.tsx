// «Enviar al móvil» (v3.31.49), the computer's side: the QR code, the link and how the sending goes. The phone that scans
// it opens the viewer's page, the two meet in a room only the code names (send/sendRoom.ts) and the drawing crosses
// directly, compressed (utils/sendDior.ts). It serves for as long as it is on screen, as many devices as scan it.
// v3.31.52: the same address as a link, to pass it in a chat: shared from a touch screen, copied elsewhere.
// v3.31.57: out of SendPanel, which shows it over the viewer; a window of its own shows it too (SendWindow.tsx).
import { useEffect, useRef, useState } from 'react';
import { Ico } from '../../../design-system';
import { useTranslation } from '../../../i18n';
import { handOverLink } from '../../../utils/handOverLink';
import { TOUCH_FIRST } from '../../../hooks/useIsMobile';
import { receiveLinkUrl, SEND_SUPPORTED, type Parcel } from '../../../utils/sendDior';
import type { TablePick } from '../../../utils/tablePick';
import { offerDior, type OfferState } from './sendRoom';
import { keepsSecondWindow } from './sendInWindow';
import { QrCode } from './QrCode';
import { TransferBar } from './TransferBar';
import { createWakeKeeper } from '../viewer/wakeKeeper';
import { CARD, RAISED, SMALL } from '../viewer/viewerStyles';
import { CloseButton } from '../viewer/CloseButton';
import { platform } from '../../../platform';

const REST = { waiting: 'viewer.send.waiting', offline: 'viewer.send.offline', sent: 'viewer.send.sent', failed: 'viewer.send.failed' } as const;

export type SendCardProps = {
	room: string;
	/** The drawing, packed; null while it is being packed. */
	parcel: Parcel | 'tooBig' | null;
	/** What goes to the table now, when it can change with the card up (offerDior). Read once for each parcel. */
	latest?: () => Promise<TablePick | null>;
	/** To go on a table (v3.32.0): it says so, and so does the link. */
	table?: boolean;
	/** The card's own window (SendWindow.tsx) or a panel over the viewer: it says how long the code works. */
	inWindow: boolean;
	onClose: () => void;
	/** Tells whoever shows it whether closing now would cut a transfer. */
	onSending?: (sending: boolean) => void;
};

export default function SendCard({ room, parcel, latest, table = false, inWindow, onClose, onSending }: SendCardProps) {
	const { t, language } = useTranslation();
	const [state, setState] = useState<OfferState>({ phase: 'waiting' });
	const ready = parcel !== null && parcel !== 'tooBig' ? parcel : null;
	useEffect(() => (ready ? offerDior(room, ready, setState, latest) : undefined), [room, ready]); // eslint-disable-line react-hooks/exhaustive-deps
	const sending = state.phase === 'sending' ? state.progress : null;
	useEffect(() => { onSending?.(sending !== null); }, [sending !== null]); // eslint-disable-line react-hooks/exhaustive-deps

	// A tablet can be the one that sends: its screen must not go to sleep with the code up (v3.31.50). Not a computer's
	// window, which stays up beside the editor for hours: the display would never sleep.
	const [wake] = useState(createWakeKeeper);
	useEffect(() => {
		if (!ready || inWindow) return;
		wake.poke();
		const awake = window.setInterval(wake.poke, 20_000);
		return () => { window.clearInterval(awake); wake.release(); };
	}, [ready, wake, inWindow]);
	const closeRef = useRef<HTMLButtonElement>(null);
	useEffect(() => { closeRef.current?.focus(); }, []);

	const page = platform.publicPage();
	const link = receiveLinkUrl(page.origin, page.pathname, room, table);
	// A phone or a tablet, whatever points at it (v3.31.63: an iPad with a trackpad was told «until you close this panel»):
	// the same rule that keeps it from sending in a window of its own (sendInWindow.ts).
	const [touch] = useState(() => !keepsSecondWindow(navigator, window.matchMedia(TOUCH_FIRST).matches));
	const canShare = touch && typeof navigator.share === 'function';
	const [handed, setHanded] = useState<'copied' | 'failed' | null>(null);
	useEffect(() => {
		if (handed !== 'copied') return;
		const back = window.setTimeout(() => setHanded(null), 2500);
		return () => window.clearTimeout(back);
	}, [handed]);
	const handOver = async () => {
		const how = await handOverLink({ url: link, text: t(table ? 'viewer.table.shareText' : 'viewer.send.shareText') }, canShare);
		setHanded(how === 'copied' || how === 'failed' ? how : null);
	};

	const line = !SEND_SUPPORTED ? t('viewer.send.unsupported')
		: parcel === null ? t('viewer.send.preparing')
		: parcel === 'tooBig' ? t('viewer.send.tooBig')
		: state.phase === 'sending' ? t('viewer.send.sending')
		: t(table && state.phase === 'waiting' ? 'viewer.table.scan' : REST[state.phase]);
	return (
		<div style={CARD}>
			<div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
				<strong style={{ flex: 1, fontSize: 17 }}>{t(table ? 'viewer.table.button' : 'viewer.send.button')}</strong>
				<CloseButton ref={closeRef} onClick={onClose} />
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
			{ready && <p style={SMALL}>{t(inWindow ? 'viewer.send.window' : touch ? 'viewer.send.stay' : 'viewer.send.whileOpen')}</p>}
			{ready && <p style={SMALL}>{t('viewer.send.size', { size: (ready.meta.bytes / 1048576).toLocaleString(language, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) })}</p>}
			<p style={SMALL}>{t('viewer.send.private')}</p>
			<p style={SMALL}>{t(table ? 'viewer.table.planB' : 'viewer.send.planB')}</p>
		</div>
	);
}
