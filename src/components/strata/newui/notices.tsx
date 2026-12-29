// The pictograms of the notices (ui/toast-provider.tsx); their box, in boxes.css. The library gives no icon to a notice that only
// informs: its pictogram goes in as a picture the style paints with ink.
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

export function hangNotices(): void {
	const { line, solid } = PICTOGRAMS.info;
	const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="${line}" fill="none" stroke="#000" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/><path d="${solid}"/></svg>`;
	document.documentElement.style.setProperty('--nu-info', `url("data:image/svg+xml,${encodeURIComponent(svg)}")`);
}
