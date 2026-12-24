import { toast, type Action } from 'sonner';
import { reloadOrStay } from './reloadFresh';

/** «Recargar» for the notice `id`: the drawing is saved, and the notice stays, without its button, until the page goes
 *  (installing a new version can take half a minute). */
export function reloadAction(id: string, t: (key: string) => string): Action {
	return {
		label: t('pwa.update.reload'),
		onClick: e => {
			e.preventDefault();
			toast.loading(t('pwa.update.reloading'), { id, description: undefined, duration: Infinity, action: undefined });
			// Still here: unsaved changes, and the browser's question was answered no.
			void reloadOrStay().then(() => toast.dismiss(id));
		},
	};
}
