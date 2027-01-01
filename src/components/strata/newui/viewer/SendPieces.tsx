// «Enviar al móvil» in the new interface: the card that sends, its window and its panel, and the wait of the one that receives
// (send/, where everything they do is).
import type { ReactNode, Ref } from 'react';
import owl from '../../../../assets/owl-qr.png';
import { useTranslation } from '../../../../i18n';
import { useSystemDark } from './useSystemDark';
import { Act, Acts, Card, Head, Key, Room } from './pieces';
import { WaitingOwl } from '../waiting/Waiting';

/** The owl in the middle of the code: its hole and itself, in modules. */
export const QR_LOGO = { image: owl, hole: { w: 9, h: 11 }, w: 7.2, h: 9.71 } as const;

export const Code = ({ size, label, children }: { size: number; label: string; children: ReactNode }) => <svg role="img" aria-label={label} viewBox={`0 0 ${size} ${size}`} className="nv-code">{children}</svg>;

type SendBoxProps = {
	title: string; cardRef: Ref<HTMLDivElement>; closeRef: Ref<HTMLButtonElement>; onClose: () => void; code: ReactNode; line: string; progress: ReactNode;
	/** What the button says; null while there is nothing to hand over. */
	hand: string | null; onHand: () => void; failed: string | null; notes: string[];
};
export const SendBox = ({ title, cardRef, closeRef, onClose, code, line, progress, hand, onHand, failed, notes }: SendBoxProps) => (
	<Card ref={cardRef} tabIndex={-1}>
		<Head ref={closeRef} title={title} onClose={onClose} />
		{code}
		<b role="status">{line}</b>
		{progress}
		{hand && <Acts><Act main onClick={onHand}><span aria-live="polite">{hand}</span></Act></Acts>}
		{failed && <p role="alert">{failed}</p>}
		{notes.map(note => <small key={note}>{note}</small>)}
	</Card>
);

/** Over the viewer. A press outside of the card is `onOutside`. */
export const PanelRoom = ({ label, onOutside, children }: { label: string; onOutside: () => void; children: ReactNode }) => (
	<Room veil role="dialog" aria-modal="true" aria-label={label} onPointerDown={e => { if (e.target === e.currentTarget) onOutside(); }}>{children}</Room>
);

/** The window of its own. `said`: with no card to show yet, or no longer. */
export function WindowPage({ said, gone, onClose, children }: { said: string; gone: boolean; onClose: () => void; children: ReactNode }) {
	const { t } = useTranslation();
	return (
		<main className="nv nv-page" data-nu={useSystemDark() ? 'dark' : 'light'}>
			<Room>{children ?? (
				<Card bare key={gone ? 'gone' : 'wait'} role={gone ? 'alert' : 'status'} style={{ flexDirection: 'row', alignItems: 'center', padding: '6px 6px 6px 16px' }}>
					{!gone && <span style={{ margin: '-8px -4px -8px -8px' }}><WaitingOwl side={44} /></span>}<span style={{ flex: 1 }}>{said}</span><Key picture="close" label={t('viewer.close')} onClick={onClose} />
				</Card>
			)}</Room>
		</main>
	);
}

export const Receiving = ({ said, progress, stay }: { said: string; progress: ReactNode; stay: string | null }) => (
	<Room style={{ pointerEvents: 'none' }}><Card bare><b role="status">{said}</b>{progress}{stay && <small>{stay}</small>}</Card></Room>
);
export const ReceiveFailed = ({ said, planB, children }: { said: string; planB: string | null; children: ReactNode }) => (
	<Room style={{ pointerEvents: 'none' }}><Card bare role="alert" style={{ pointerEvents: 'auto' }}><b>{said}</b>{planB && <small>{planB}</small>}<Acts>{children}</Acts></Card></Room>
);

/** A part of the app that could not be loaded. */
export function Unavailable({ children }: { children: ReactNode }) {
	const { t } = useTranslation();
	return <Room veil><Card bare role="alert"><span>{t('viewer.send.unavailable')}</span><Acts>{children}</Acts></Card></Room>;
}
