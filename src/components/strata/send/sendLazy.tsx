// «Enviar al móvil» (v3.31.49): the two screens, each in a chunk of its own with Trystero, loaded when asked for. A chunk
// that cannot be loaded (Diorame was updated with this tab open, or there is no network) says so and offers to reload:
// it never takes the viewer down with it.
import { lazy, Suspense, useState, type ComponentType } from 'react';
import { Ico } from '../../../design-system';
import { useTranslation } from '../../../i18n';
import { reloadFresh } from '../../../utils/reloadFresh';
import { CARD, ROUND, SOLID } from '../viewer/viewerStyles';

function SendUnavailable({ onClose }: { onClose?: () => void }) {
	const { t } = useTranslation();
	const [reloading, setReloading] = useState(false);
	return (
		<div style={{ position: 'absolute', inset: 0, zIndex: 2, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
			<div role="alert" style={CARD}>
				<span>{t('viewer.send.unavailable')}</span>
				<div style={{ display: 'flex', gap: 8 }}>
					<button type="button" disabled={reloading} onClick={() => { setReloading(true); void reloadFresh(); }} style={SOLID}>{t('pwa.update.reload')}</button>
					{onClose && <button type="button" aria-label={t('viewer.close')} title={t('viewer.close')} onClick={onClose} style={ROUND}><Ico name="x" size={20} /></button>}
				</div>
			</div>
		</div>
	);
}

type PanelProps = { project: unknown; focalMm: number | null; onClose: () => void };
type ReceiverProps = { room: string | null; onDrawing: (json: ArrayBuffer, focalMm: number | null) => void; onOpenFile: () => void };
const Panel = lazy<ComponentType<PanelProps>>(() => import('./SendPanel').catch(() => ({ default: SendUnavailable })));
const Receiver = lazy<ComponentType<ReceiverProps>>(() => import('./ReceiveDior').catch(() => ({ default: () => <SendUnavailable /> })));

/** The computer's side: the QR code and how the sending goes. */
export const SendPanel = (props: PanelProps) => <Suspense fallback={null}><Panel {...props} /></Suspense>;
/** The phone's side: waits for the drawing and hands it over. */
export const ReceiveDior = (props: ReceiverProps) => <Suspense fallback={null}><Receiver {...props} /></Suspense>;
