// The pictograms of the notices (ui/toast-provider.tsx); their box, in boxes.css. The library gives no icon to a notice that only
// informs: its pictogram goes in as a picture the style paints with ink.
import { useEffect } from 'react';
import { toast, useSonner } from 'sonner';
import PICTOGRAMS from './pictograms.json';
import { Icon } from './glyphs';

export const NOTICES = {
	success: <Icon name="done" />,
	info: <Icon name="info" />,
	warning: <Icon name="alert" />,
	error: <span className="nu-failed"><Icon name="alert" /></span>,
	loading: <span className="nu-waiting"><Icon name="waiting" /></span>,
	close: <Icon name="close" size={18} />,
};

/** A notice takes the place of the one before that says the same: saving again and again leaves one, not a pile. A new one each time, and not the
 *  same one brought up to date: that would be lost if the one before were on its way out. */
export function OneOfEach() {
	const { toasts } = useSonner();   // the newest first
	useEffect(() => {
		const seen = new Set<string>();
		for (const { id, type, title } of toasts) {
			if (typeof title !== 'string') continue;
			const kind = `${type}:${title}`;
			if (seen.has(kind)) toast.dismiss(id); else seen.add(kind);
		}
	}, [toasts]);
	// One that was out before this style and its letters was measured without them, and those under it would not be left their room. Said again, it is measured again.
	useEffect(() => {
		void document.fonts.load("600 14px 'Parkinsans Variable'").finally(() => { for (const is of toast.getToasts()) if ('title' in is) toast(is.title, { id: is.id, cancel: is.cancel ?? null }); });
	}, []);
	return null;
}

export function hangNotices(): void {
	const { line, solid } = PICTOGRAMS.info;
	const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="${line}" fill="none" stroke="#000" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/><path d="${solid}"/></svg>`;
	document.documentElement.style.setProperty('--nu-info', `url("data:image/svg+xml,${encodeURIComponent(svg)}")`);
}
