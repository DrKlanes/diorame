// «Enviar al móvil» over the diorama viewer: the drawing packed as it was when the panel opened, and the card
// (SendCard.tsx) in a dialog. A computer sends from a window of its own (utils/sendWindow.ts); this panel
// stays for touch screens, where a page that is not in front stops sending, and for when that window cannot open.
import { useEffect, useState } from 'react';
import { T } from '../../../design-system/tokens';
import { useTranslation } from '../../../i18n';
import { packDior, SEND_SUPPORTED, type Parcel } from '../../../utils/sendDior';
import type { SentLook } from '../../../utils/viewerFraming';
import SendCard from './SendCard';
import { worn } from '../viewer/look';
import { CARD_ROOM } from '../viewer/viewerStyles';

/** `project`: the drawing as the viewer shows it. `look`: the lens and the framing it is being looked at with, for the phone to open on.
 *  `room`: the viewer's, one for as long as it is open: the panel closed and opened again gives the same link. */
export default function SendPanel({ room, project, look, table = false, onClose }: { room: string; project: unknown; look: SentLook; table?: boolean; onClose: () => void }) {
	const { t } = useTranslation();
	const [parcel, setParcel] = useState<Parcel | 'tooBig' | null>(null);
	const [sending, setSending] = useState(false);

	// Packed once, as it was when the panel opened.
	useEffect(() => {
		if (!SEND_SUPPORTED) return;
		let gone = false;
		void packDior(project, look).then(packed => { if (!gone) setParcel(packed); });
		return () => { gone = true; };
	}, []); // eslint-disable-line react-hooks/exhaustive-deps

	const label = t(table ? 'viewer.table.button' : 'viewer.send.button'), dress = worn();
	const card = <SendCard room={room} parcel={parcel} table={table} inWindow={false} onClose={onClose} onSending={setSending} />;
	// A press outside closes it, but not half-way through a transfer: that would cut it.
	const onOutside = () => { if (!sending) onClose(); };
	if (dress) return <dress.PanelRoom label={label} onOutside={onOutside}>{card}</dress.PanelRoom>;
	return (
		<div role="dialog" aria-modal="true" aria-label={label} onPointerDown={e => { if (e.target === e.currentTarget) onOutside(); }}
			style={{ ...CARD_ROOM, zIndex: 2, background: T.viewer.backdrop }}>
			{card}
		</div>
	);
}
