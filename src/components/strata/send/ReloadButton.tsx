// «Recargar» onto the newest version (utils/reloadFresh.ts), for the messages of «Enviar al móvil». Once pressed it stays
// disabled and says so until the page goes: installing a version can take half a minute on mobile data. It
// comes back if the page did not go (the browser asked about unsaved changes and the answer was no).
import { useState } from 'react';
import { useTranslation } from '../../../i18n';
import { reloadOrStay } from '../../../utils/reloadFresh';
import { worn } from '../viewer/look';
import { SOLID } from '../viewer/viewerStyles';

export function ReloadButton() {
	const { t } = useTranslation();
	const [reloading, setReloading] = useState(false);
	const reload = () => { setReloading(true); void reloadOrStay().then(() => setReloading(false)); };
	const dress = worn();
	if (dress) return <dress.Act main disabled={reloading} onClick={reload}>{t(reloading ? 'pwa.update.reloading' : 'pwa.update.reload')}</dress.Act>;
	return (
		<button type="button" disabled={reloading} onClick={reload} style={reloading ? { ...SOLID, opacity: 0.6, cursor: 'default' } : SOLID}>
			{t(reloading ? 'pwa.update.reloading' : 'pwa.update.reload')}
		</button>
	);
}
