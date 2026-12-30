// «Enviar al móvil»: the two screens, each in a chunk of its own with Trystero, loaded when asked for. A chunk
// that cannot be loaded (Diorame was updated with this tab open, or there is no network) says so and offers to reload:
// it never takes the viewer down with it.
import { lazy, Suspense, type ComponentType } from 'react';
import { useTranslation } from '../../../i18n';
import { ReloadButton } from './ReloadButton';
import type { SentLook } from '../../../utils/viewerFraming';
import type { SendCardProps } from './SendCard';
import { CARD, CARD_ROOM, RAISED } from '../viewer/viewerStyles';
import { CloseButton } from '../viewer/CloseButton';
import { worn } from '../viewer/look';

export function SendUnavailable({ onClose, onOpenFile }: { onClose?: () => void; onOpenFile?: () => void }) {
	const { t } = useTranslation();
	const dress = worn();
	if (dress) return (
		<dress.Unavailable>
			<ReloadButton />
			{onOpenFile && <dress.Act onClick={onOpenFile}>{t('viewer.open')}</dress.Act>}
			{onClose && <dress.Act onClick={onClose}>{t('viewer.close')}</dress.Act>}
		</dress.Unavailable>
	);
	return (
		<div style={{ ...CARD_ROOM, zIndex: 2 }}>
			<div role="alert" style={CARD}>
				<span>{t('viewer.send.unavailable')}</span>
				<div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
					<ReloadButton />
					{/* The phone's way on that needs none of this */}
					{onOpenFile && <button type="button" onClick={onOpenFile} style={RAISED}>{t('viewer.open')}</button>}
					{onClose && <CloseButton onClick={onClose} />}
				</div>
			</div>
		</div>
	);
}

type PanelProps = { room: string; project: unknown; look: SentLook; table?: boolean; onClose: () => void };
type ReceiverProps = { room: string | null; onDrawing: (json: ArrayBuffer, look: SentLook) => void; onOpenFile?: () => void };
const Panel = lazy<ComponentType<PanelProps>>(() => import('./SendPanel').catch(() => ({ default: SendUnavailable })));
const Card = lazy<ComponentType<SendCardProps>>(() => import('./SendCard').catch(() => ({ default: ({ onClose }: SendCardProps) => <SendUnavailable onClose={onClose} /> })));
const Receiver = lazy<ComponentType<ReceiverProps>>(() => import('./ReceiveDior').catch(() => ({ default: ({ onOpenFile }: ReceiverProps) => <SendUnavailable onOpenFile={onOpenFile} /> })));

/** The computer's side: the QR code and how the sending goes. */
export const SendPanel = (props: PanelProps) => <Suspense fallback={null}><Panel {...props} /></Suspense>;
/** The card alone, for the window that sends on its own (SendWindow.tsx). */
export const SendCard = (props: SendCardProps) => <Suspense fallback={null}><Card {...props} /></Suspense>;
/** The phone's side: waits for the drawing and hands it over. */
export const ReceiveDior = (props: ReceiverProps) => <Suspense fallback={null}><Receiver {...props} /></Suspense>;
