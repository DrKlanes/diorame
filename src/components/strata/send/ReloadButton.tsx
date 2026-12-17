// «Recargar» onto the newest version (utils/reloadFresh.ts), for the messages of «Enviar al móvil». Once pressed it stays
// disabled and says so until the page goes: installing a version can take half a minute on mobile data (v3.31.50). It
// comes back if the page did not go (the browser asked about unsaved changes and the answer was no).
import { useState } from 'react';
import { useTranslation } from '../../../i18n';
import { reloadOrStay } from '../../../utils/reloadFresh';
import { SOLID } from '../viewer/viewerStyles';

export function ReloadButton() {
	const { t } = useTranslation();
	const [reloading, setReloading] = useState(false);
	return (
		<button type="button" disabled={reloading} onClick={() => { setReloading(true); void reloadOrStay().then(() => setReloading(false)); }} style={reloading ? { ...SOLID, opacity: 0.6, cursor: 'default' } : SOLID}>
			{t(reloading ? 'pwa.update.reloading' : 'pwa.update.reload')}
		</button>
	);
}
