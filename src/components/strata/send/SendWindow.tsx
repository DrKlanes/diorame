// «Enviar al móvil» in a window of its own (v3.31.57): the page at `/?enviar#<key>~<when>`, outside the editor and its
// provider (App.tsx). It reads the drawing the viewer left for it (utils/sendWindow.ts) and shows the card that serves
// it (SendCard.tsx) for as long as it stays open, whatever the editor does meanwhile. Pressed again in the viewer, the
// address changes after the # only: the card takes the new entry, with the same room and link.
import { useEffect, useState } from 'react';
import { T } from '../../../design-system/tokens';
import { useTranslation } from '../../../i18n';
import { pruneSends, sendWindowOf, takeSend, type SendEntry } from '../../../utils/sendWindow';
import { SendCard } from './sendLazy';
import { CARD, CARD_ROOM, ROUND } from '../viewer/viewerStyles';
import { Ico } from '../../../design-system';

/** How long the window waits for the viewer to leave the drawing (packing a large one takes a few seconds). */
const WAIT_MS = 60_000, EVERY_MS = 300;

const close = () => window.close();

export default function SendWindow() {
	const { t } = useTranslation();
	const [asked, setAsked] = useState(() => sendWindowOf(window.location.hash));
	const [entry, setEntry] = useState<SendEntry | null>(null);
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
		const until = Date.now() + WAIT_MS;
		const look = async () => {
			const found = await takeSend(asked.key, asked.at);
			if (stop) return;
			if (found) { setEntry(found); setGone(false); void pruneSends(asked.key, Date.now()); }
			else if (Date.now() < until) timer = window.setTimeout(look, EVERY_MS);
			else setGone(true);
		};
		void look();
		return () => { stop = true; window.clearTimeout(timer); };
	}, [asked]);

	const name = entry?.name;
	useEffect(() => { document.title = name ? t('viewer.send.windowTitle', { name }) : t('viewer.send.button'); }, [name, t]);

	return (
		<main style={{ position: 'fixed', inset: 0, background: T.viewer.ink }}>
			<div style={CARD_ROOM}>
				{entry ? <SendCard room={entry.room} parcel={entry.parcel} inWindow onClose={close} /> : (
					<div key={gone ? 'gone' : 'wait'} role={gone ? 'alert' : 'status'} style={{ ...CARD, flexDirection: 'row', alignItems: 'center' }}>
						<span style={{ flex: 1 }}>{t(gone ? 'viewer.send.gone' : 'viewer.send.preparing')}</span>
						<button type="button" aria-label={t('viewer.close')} title={t('viewer.close')} onClick={close} style={ROUND}><Ico name="x" size={20} /></button>
					</div>
				)}
			</div>
		</main>
	);
}
