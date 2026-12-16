// «Enviar al móvil» (v3.31.49), the phone's side: the viewer's page opened from the QR code (`?ver&conexion=recibir#<room>`).
// It starts by itself, says what it is doing in the middle of the picture, and hands the drawing to the viewer. When it
// cannot, it says why and leaves a way on: try again, or open the file by hand.
import { useEffect, useState } from 'react';
import { useTranslation } from '../../../i18n';
import { analytics } from '../../../analytics/analytics';
import { reloadFresh } from '../../../utils/reloadFresh';
import { SEND_SUPPORTED } from '../../../utils/sendDior';
import { acceptDior, type AcceptState } from './sendRoom';
import { createWakeKeeper } from '../viewer/wakeKeeper';
import { CARD, CHIP, SOLID } from '../viewer/viewerStyles';

type Why = Extract<AcceptState, { phase: 'failed' }>['why'] | 'noRoom' | 'unsupported';
const WHY = {
	noPeer: 'viewer.receive.noPeer', lost: 'viewer.receive.lost', damaged: 'viewer.receive.damaged', newer: 'viewer.receive.newer',
	noRoom: 'viewer.receive.noRoom', unsupported: 'viewer.receive.unsupported',
} as const;

/** `room`: the one the link names; null when the link lost it. `onDrawing`: the JSON of a .dior and the lens it was sent with. */
export default function ReceiveDior({ room, onDrawing, onOpenFile }: { room: string | null; onDrawing: (json: ArrayBuffer, focalMm: number | null) => void; onOpenFile: () => void }) {
	const { t } = useTranslation();
	const cannot: Why | null = !SEND_SUPPORTED ? 'unsupported' : room === null ? 'noRoom' : null;
	const [attempt, setAttempt] = useState(0);
	const [failed, setFailed] = useState<Why | null>(cannot);
	const [progress, setProgress] = useState<number | null>(null);
	const [wake] = useState(createWakeKeeper);

	useEffect(() => {
		if (cannot || room === null) { analytics.viewerReceived(cannot ?? 'noRoom'); return; }
		setFailed(null);
		setProgress(null);
		// The wait and a transfer on mobile data last: the screen must not go to sleep meanwhile (iOS drops the connection
		// with it). Nothing is said while waiting, so the lock is kept by the clock, until it ends.
		wake.poke();
		const awake = window.setInterval(wake.poke, 20_000);
		const stop = acceptDior(room, state => {
			if (state.phase === 'receiving') setProgress(state.progress);
			else if (state.phase === 'failed') { window.clearInterval(awake); analytics.viewerReceived(state.why); setFailed(state.why); }
			else if (state.phase === 'done') { window.clearInterval(awake); analytics.viewerReceived('done'); onDrawing(state.json, state.focalMm); }
		});
		return () => { window.clearInterval(awake); stop(); wake.release(); };
	}, [room, attempt]); // eslint-disable-line react-hooks/exhaustive-deps

	if (failed === null) return (
		<div role="status" style={{ position: 'absolute', left: 16, right: 16, top: '46%', textAlign: 'center', pointerEvents: 'none' }}>
			<span style={{ ...CHIP, cursor: 'default' }}>{progress === null ? t('viewer.receive.connecting') : t('viewer.receive.receiving', { percent: Math.round(progress * 100) })}</span>
		</div>
	);
	return (
		<div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, pointerEvents: 'none' }}>
			<div role="alert" style={{ ...CARD, pointerEvents: 'auto' }}>
				<span style={{ fontWeight: 600 }}>{t(WHY[failed])}</span>
				<span style={{ fontSize: 12.5, opacity: 0.72 }}>{t('viewer.receive.planB')}</span>
				<div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
					{failed === 'newer' ? <button type="button" onClick={() => { void reloadFresh(); }} style={SOLID}>{t('pwa.update.reload')}</button>
						: failed !== 'noRoom' && failed !== 'unsupported' && <button type="button" onClick={() => setAttempt(n => n + 1)} style={SOLID}>{t('viewer.receive.retry')}</button>}
					<button type="button" onClick={onOpenFile} style={{ ...CHIP, background: 'rgba(255,255,255,0.16)' }}>{t('viewer.open')}</button>
				</div>
			</div>
		</div>
	);
}
