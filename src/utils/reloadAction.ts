import { createElement } from 'react';
import { toast, type Action } from 'sonner';
import { NEW_INTERFACE } from './newInterface';
import { reloadOrStay } from './reloadFresh';

/** «Recargar» for the notice `id`: the drawing is saved, and the notice stays until the page goes (installing a new version
 *  can take half a minute). In the new interface it is the button that says so, and nothing moves; today's goes without it. */
export function reloadAction(id: string, t: (key: string) => string): Action {
	const then = t('pwa.update.reloading'), says = (word: string) => createElement('span', { 'data-then': then }, word);
	return {
		label: says(t('pwa.update.reload')),
		onClick: e => {
			e.preventDefault();
			const now = NEW_INTERFACE && toast.getToasts().find(is => is.id === id);
			if (now && 'title' in now) toast.loading(now.title, { id, duration: Infinity, action: { label: says(then), onClick: e => e.preventDefault() } });
			else toast.loading(then, { id, description: undefined, duration: Infinity, action: undefined });
			// Still here: unsaved changes, and the browser's question was answered no.
			void reloadOrStay().then(() => toast.dismiss(id));
		},
	};
}
