// A link handed over to someone else (v3.31.52): the device's own share sheet where it is asked for and there is one, the
// clipboard otherwise. Out of the mobile gate (MobileBlockScreenV2), which had it inline; «Enviar al móvil» uses it too.

/** `dismissed`: the share sheet was closed without choosing. `failed`: nothing left this page, and the caller has to say so. */
export type HandedOver = 'shared' | 'copied' | 'dismissed' | 'failed';

/** Clipboard fallback for contexts without navigator.clipboard (insecure origin, old WebView). */
function legacyCopy(text: string): boolean {
	const back = document.activeElement;
	const ta = document.createElement('textarea');
	ta.value = text;
	ta.setAttribute('readonly', '');
	ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
	document.body.appendChild(ta);
	ta.select();
	let ok = false;
	try { ok = document.execCommand('copy'); } catch { ok = false; }
	document.body.removeChild(ta);
	if (back instanceof HTMLElement) back.focus();
	return ok;
}

/** Call it straight from the press: both the share sheet and the clipboard ask for one. `text` goes only with a share:
 *  what is copied is the link alone, ready to paste anywhere. */
export async function handOverLink(link: { url: string; text: string }, withShareSheet: boolean): Promise<HandedOver> {
	if (withShareSheet && typeof navigator.share === 'function') {
		try {
			await navigator.share({ title: 'Diorame', text: link.text, url: link.url });
			return 'shared';
		} catch (err) {
			if (err instanceof DOMException && err.name === 'AbortError') return 'dismissed';
		}
	}
	try {
		await navigator.clipboard.writeText(link.url);
		return 'copied';
	} catch {
		return legacyCopy(link.url) ? 'copied' : 'failed';
	}
}
