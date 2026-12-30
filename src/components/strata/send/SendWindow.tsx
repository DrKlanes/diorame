// «Enviar al móvil» in a window of its own: the page at `/?enviar#<key>~<when>`, outside the editor and its
// provider (App.tsx). It reads the drawing the viewer left for it (utils/sendWindow.ts) and shows the card that serves
// it (SendCard.tsx) for as long as it stays open, whatever the editor does meanwhile. Pressed again in the viewer, the
// address changes after the # only: the card takes the new entry, with the same room and link, once it is not half-way
// through sending the one it had.
import { useEffect, useState } from 'react';
import { T } from '../../../design-system/tokens';
import { useTranslation } from '../../../i18n';
import { entryToServe, pruneSends, sendStillComing, sendWindowOf, takePick, takeSend, type SendEntry } from '../../../utils/sendWindow';
import { SendCard } from './sendLazy';
import { CARD, CARD_ROOM } from '../viewer/viewerStyles';
import { CloseButton } from '../viewer/CloseButton';
import { useDress } from '../viewer/look';

const EVERY_MS = 300;

export default function SendWindow() {
	const { t } = useTranslation();
	const dress = useDress();
	const [asked, setAsked] = useState(() => sendWindowOf(window.location.hash));
	const [entry, setEntry] = useState<SendEntry | null>(null);
	// The entry of a later press, and whether the one on screen is crossing to a device right now.
	const [next, setNext] = useState<SendEntry | null>(null);
	const [sending, setSending] = useState(false);
	const [gone, setGone] = useState(asked === null);

	useEffect(() => {
		const onHash = () => setAsked(sendWindowOf(window.location.hash));
		window.addEventListener('hashchange', onHash);
		return () => window.removeEventListener('hashchange', onHash);
	}, []);
	useEffect(() => {
		if (!asked) { setGone(true); return; }
		setGone(false);
		let stop = false, timer = 0;
		const look = async () => {
			const found = await takeSend(asked.key, asked.at);
			if (stop) return;
			if (found) { setNext(found); setGone(false); void pruneSends(asked.key, Date.now()); }
			else if (sendStillComing(asked.at, Date.now())) timer = window.setTimeout(look, EVERY_MS);
			else setGone(true);
		};
		void look();
		return () => { stop = true; window.clearTimeout(timer); };
	}, [asked]);

	useEffect(() => {
		if (next === null || entryToServe(entry, next, sending) !== next) return;
		setEntry(next);
		setNext(null);
	}, [entry, next, sending]);
	// A window the viewer did not open (restored, or its address typed) cannot close itself: it stops serving and says so.
	const close = () => {
		window.close();
		window.setTimeout(() => { setEntry(null); setNext(null); setAsked(null); }, 300);
	};

	const name = entry?.name, table = entry?.table === true;
	useEffect(() => { document.title = name ? t(table ? 'viewer.table.windowTitle' : 'viewer.send.windowTitle', { name }) : t(table ? 'viewer.table.button' : 'viewer.send.button'); }, [name, table, t]);

	const card = entry && <SendCard room={entry.room} parcel={entry.parcel} table={table} inWindow latest={async () => (asked ? takePick(asked.key, entry.at) : null)} onClose={close} onSending={setSending} />;
	const said = t(gone ? 'viewer.send.gone' : 'viewer.send.preparing');
	if (dress) return <dress.WindowPage said={said} gone={gone} onClose={close}>{card}</dress.WindowPage>;
	return (
		<main style={{ position: 'fixed', inset: 0, background: T.viewer.ink }}>
			<div style={CARD_ROOM}>
				{card ?? (
					<div key={gone ? 'gone' : 'wait'} role={gone ? 'alert' : 'status'} style={{ ...CARD, flexDirection: 'row', alignItems: 'center' }}>
						<span style={{ flex: 1 }}>{said}</span>
						<CloseButton onClick={close} />
					</div>
				)}
			</div>
		</main>
	);
}
