// The viewer's «Enviar al móvil» on a computer: opens the window first (a browser only lets a press open one,
// and only at once), then packs the drawing and leaves it for it (utils/sendWindow.ts). False when no window opened
// (blocked): the viewer shows its panel instead. A window that never got its drawing is closed and `onFail` runs; one
// already serving keeps serving what it had.
import { packDior } from '../../../utils/sendDior';
import { SEND_WINDOW, sendWindowUrl, shelvePick, shelveSend } from '../../../utils/sendWindow';
import { tableInkTail } from '../../../utils/tableInk';
import type { TablePick } from '../../../utils/tablePick';
import type { SentLook } from '../../../utils/viewerFraming';

/** Windows that got a drawing once; and for each window, its last press: an earlier one that finishes packing later
 *  is dropped, or it would leave an older entry than the one the window waits for, and the window would wait for ever. */
const served = new Set<string>(), latest = new Map<string, number>();

/**
 * Whether this device keeps a second window working while its user is in another one. Not on a phone or a tablet,
 * whatever points at it (an iPad with a trackpad, Android with a mouse): there the window is a tab, and a tab that is not
 * in front stops sending. A computer with a touch screen does keep it.
 */
export function keepsSecondWindow(nav: { userAgent: string; maxTouchPoints: number }, touchFirst: boolean): boolean {
	if (touchFirst || /Android|iPhone|iPad|iPod/.test(nav.userAgent)) return false;
	// iPadOS asks for desktop sites as a Mac; a Mac has no touch points.
	return !(/Macintosh/.test(nav.userAgent) && nav.maxTouchPoints > 1);
}

export function sendInWindow(send: { key: string; room: string; project: unknown; look: SentLook; table?: boolean }, onFail: () => void): boolean {
	const at = Date.now();
	// Same name for the same viewer: pressed again, the window it opened before takes the drawing again (new framing).
	const win = window.open(sendWindowUrl(window.location.origin, window.location.pathname, send.key, at, tableInkTail(window.location.search)), `diorame-send-${send.key}`, SEND_WINDOW.features);
	if (!win) return false;
	// The window has no way back into the editor; pressed again, it comes to the front (Firefox leaves it where it was).
	try { win.opener = null; win.focus(); } catch { /* already without one */ }
	latest.set(send.key, at);
	const p = send.project as { projectName?: unknown };
	const name = typeof p?.projectName === 'string' && p.projectName.trim() ? p.projectName.trim() : null;
	void packDior(send.project, send.look)
		.then(parcel => latest.get(send.key) !== at || shelveSend(send.key, { room: send.room, at, name, parcel, table: send.table }))
		.catch(() => false)
		.then(kept => {
			if (latest.get(send.key) !== at) return;
			if (kept) { served.add(send.key); return; }
			if (served.has(send.key)) return;
			try { win.close(); } catch { /* gone */ }
			onFail();
		});
	return true;
}

/** What goes to the table changed in the viewer: the window that is already up hands over the new one. */
export function changeSent(key: string | null, table: TablePick): void {
	if (key && latest.has(key)) void shelvePick(key, table, Date.now());
}
