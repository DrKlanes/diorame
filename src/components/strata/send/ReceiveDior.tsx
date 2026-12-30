// «Enviar al móvil», the phone's side: the viewer's page opened from the QR code (`?ver&conexion=recibir#<room>`).
// It starts by itself, says what it is doing in the middle of the picture, and hands the drawing to the viewer. When it
// cannot, it says why and leaves a way on: try again, or open the file by hand. On a phone, where nobody keeps .dior files,
// the example instead; «Open» is still among the viewer's buttons.
import { useEffect, useState } from 'react';
import { useTranslation } from '../../../i18n';
import { analytics } from '../../../analytics/analytics';
import { isPhone } from '../../../hooks/useIsMobile';
import { isAppleTouchWebKit } from '../../../utils/appleTouch';
import { SEND_SUPPORTED } from '../../../utils/sendDior';
import type { SentLook } from '../../../utils/viewerFraming';
import { acceptDior, type AcceptState } from './sendRoom';
import { ReloadButton } from './ReloadButton';
import { TransferBar } from './TransferBar';
import { createWakeKeeper } from '../viewer/wakeKeeper';
import { worn } from '../viewer/look';
import { CARD, CARD_ROOM, RAISED, SMALL, SOLID } from '../viewer/viewerStyles';

/** `nat` and `relays`: nobody came and it is known why, so the way out is another one. */
type Why = Extract<AcceptState, { phase: 'failed' }>['why'] | 'nat' | 'relays' | 'noRoom' | 'unsupported';
const WHY = {
	noPeer: 'viewer.receive.noPeer', lost: 'viewer.receive.lost', damaged: 'viewer.receive.damaged', newer: 'viewer.receive.newer',
	nat: 'viewer.receive.nat', relays: 'viewer.receive.relays', noRoom: 'viewer.receive.noRoom', unsupported: 'viewer.receive.unsupported',
} as const;

/** `room`: the one the link names; null when the link lost it. `onDrawing`: the JSON of a .dior and the lens and the framing it was sent with. */
export default function ReceiveDior({ room, onDrawing, onOpenFile }: { room: string | null; onDrawing: (json: ArrayBuffer, look: SentLook) => void; onOpenFile?: () => void }) {
	const { t } = useTranslation();
	const cannot: Why | null = !SEND_SUPPORTED ? 'unsupported' : room === null ? 'noRoom' : null;
	const [phone] = useState(isPhone);
	const [attempt, setAttempt] = useState(0);
	const [failed, setFailed] = useState<Why | null>(cannot);
	const [progress, setProgress] = useState<number | null>(null);
	const [wake] = useState(createWakeKeeper);

	useEffect(() => {
		if (cannot || room === null) { analytics.sendFailed(cannot ?? 'noRoom'); return; }
		setFailed(null);
		setProgress(null);
		// The wait and a transfer on mobile data last: the screen must not go to sleep meanwhile (iOS drops the connection
		// with it). Nothing is said while waiting, so the lock is kept by the clock, until it ends.
		wake.poke();
		const awake = window.setInterval(wake.poke, 20_000);
		const stop = acceptDior(room, state => {
			if (state.phase === 'receiving') setProgress(state.progress);
			else if (state.phase === 'failed') { window.clearInterval(awake); setFailed(state.why === 'noPeer' && state.cause !== 'nobody' ? state.cause : state.why); if (state.why === 'noPeer') analytics.sendTimeout(state.cause); else analytics.sendFailed(state.why); }
			else if (state.phase === 'done') { window.clearInterval(awake); analytics.sendOk(); onDrawing(state.json, { focalMm: state.focalMm, framing: state.framing, table: state.table }); }
		});
		return () => { window.clearInterval(awake); stop(); wake.release(); };
	}, [room, attempt]); // eslint-disable-line react-hooks/exhaustive-deps

	const dress = worn(), again = () => setAttempt(n => n + 1), example = () => window.location.assign(`${window.location.pathname}?ver`);
	if (dress) return failed === null ? (
		<dress.Receiving said={t(progress === null ? 'viewer.receive.connecting' : 'viewer.receive.receiving')} stay={isAppleTouchWebKit() ? t('viewer.receive.stay') : null}
			progress={progress !== null && <TransferBar progress={progress} label={t('viewer.receive.receiving')} />} />
	) : (
		<dress.ReceiveFailed said={t(WHY[failed])} planB={phone ? null : t('viewer.receive.planB')}>
			{failed === 'newer' ? <ReloadButton /> : failed !== 'noRoom' && failed !== 'unsupported' && <dress.Act main onClick={again}>{t('viewer.receive.retry')}</dress.Act>}
			{phone ? <dress.Act onClick={example}>{t('viewer.receive.example')}</dress.Act> : onOpenFile && <dress.Act onClick={onOpenFile}>{t('viewer.open')}</dress.Act>}
		</dress.ReceiveFailed>
	);
	if (failed === null) return (
		<div style={{ ...CARD_ROOM, pointerEvents: 'none' }}>
			<div style={{ ...CARD, gap: 10 }}>
				<span role="status" style={{ fontWeight: 600 }}>{progress === null ? t('viewer.receive.connecting') : t('viewer.receive.receiving')}</span>
				{progress !== null && <TransferBar progress={progress} label={t('viewer.receive.receiving')} />}
				{/* iOS drops the connection as soon as the page is not in front */}
				{isAppleTouchWebKit() && <span style={SMALL}>{t('viewer.receive.stay')}</span>}
			</div>
		</div>
	);
	return (
		<div style={{ ...CARD_ROOM, pointerEvents: 'none' }}>
			<div role="alert" style={{ ...CARD, pointerEvents: 'auto' }}>
				<span style={{ fontWeight: 600 }}>{t(WHY[failed])}</span>
				{!phone && <span style={SMALL}>{t('viewer.receive.planB')}</span>}
				<div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
					{failed === 'newer' ? <ReloadButton />
						: failed !== 'noRoom' && failed !== 'unsupported' && <button type="button" onClick={again} style={SOLID}>{t('viewer.receive.retry')}</button>}
					{phone
						? <button type="button" onClick={example} style={RAISED}>{t('viewer.receive.example')}</button>
						: onOpenFile && <button type="button" onClick={onOpenFile} style={RAISED}>{t('viewer.open')}</button>}
				</div>
			</div>
		</div>
	);
}
