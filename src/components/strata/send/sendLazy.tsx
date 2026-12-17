// «Enviar al móvil» (v3.31.49): the two screens, each in a chunk of its own with Trystero, loaded when asked for. A chunk
// that cannot be loaded (Diorame was updated with this tab open, or there is no network) says so and offers to reload:
// it never takes the viewer down with it.
import { lazy, Suspense, type ComponentType } from 'react';
import { Ico } from '../../../design-system';
import { useTranslation } from '../../../i18n';
import { ReloadButton } from './ReloadButton';
import type { SentLook } from '../../../utils/viewerFraming';
import type { SendCardProps } from './SendCard';
import { CARD, CARD_ROOM, RAISED, ROUND } from '../viewer/viewerStyles';

function SendUnavailable({ onClose, onOpenFile }: { onClose?: () => void; onOpenFile?: () => void }) {
	const { t } = useTranslation();
	return (
		<div style={{ ...CARD_ROOM, zIndex: 2 }}>
			<div role="alert" style={CARD}>
				<span>{t('viewer.send.unavailable')}</span>
				<div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
					<ReloadButton />
					{/* The phone's way on that needs none of this (v3.31.50) */}
					{onOpenFile && <button type="button" onClick={onOpenFile} style={RAISED}>{t('viewer.open')}</button>}
					{onClose && <button type="button" aria-label={t('viewer.close')} title={t('viewer.close')} onClick={onClose} style={ROUND}><Ico name="x" size={20} /></button>}
				</div>
			</div>
		</div>
	);
}

type PanelProps = { room: string; project: unknown; look: SentLook; onClose: () => void };
type ReceiverProps = { room: string | null; onDrawing: (json: ArrayBuffer, look: SentLook) => void; onOpenFile: () => void };
const Panel = lazy<ComponentType<PanelProps>>(() => import('./SendPanel').catch(() => ({ default: SendUnavailable })));
const Card = lazy<ComponentType<SendCardProps>>(() => import('./SendCard').catch(() => ({ default: ({ onClose }: SendCardProps) => <SendUnavailable onClose={onClose} /> })));
const Receiver = lazy<ComponentType<ReceiverProps>>(() => import('./ReceiveDior').catch(() => ({ default: ({ onOpenFile }: ReceiverProps) => <SendUnavailable onOpenFile={onOpenFile} /> })));

/** The computer's side: the QR code and how the sending goes. */
export const SendPanel = (props: PanelProps) => <Suspense fallback={null}><Panel {...props} /></Suspense>;
/** The card alone, for the window that sends on its own (SendWindow.tsx, v3.31.57). */
export const SendCard = (props: SendCardProps) => <Suspense fallback={null}><Card {...props} /></Suspense>;
/** The phone's side: waits for the drawing and hands it over. */
export const ReceiveDior = (props: ReceiverProps) => <Suspense fallback={null}><Receiver {...props} /></Suspense>;
