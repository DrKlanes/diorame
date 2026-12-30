import React from 'react';
import { analytics } from '../analytics/analytics';
import { useTranslation } from '../i18n';
import { DiButton } from '../design-system/DiButton';
import { TYPE } from '../design-system/tokens';
import { NEW_INTERFACE } from '../utils/newInterface';
import { reloadOrStay } from '../utils/reloadFresh';

// Error boundary raíz. Ante un error de render: `exception` con fatal: true y una pantalla
// mínima. NO toca el autoguardado (vive en IndexedDB y este componente no lo lee ni lo escribe): tras
// recargar, el modal de bienvenida ofrece «Continuar trabajo anterior». El tema sale de
// prefers-color-scheme (el estado del tema vive en el reducer, que es justo lo que pudo romperse).
// «Recargar» activates a newer version first if there is one (`reloadFresh`). A plain reload brings back the
// precached shell, the same version that has just failed, and this screen has no update toast to get out of it.

/** With the new interface, its colours and its button, written here: nothing of what is downloaded apart can be missing (newui/). */
function newLook() {
	const nu = document.documentElement.dataset.nu, dark = nu ? nu === 'dark' : window.matchMedia?.('(prefers-color-scheme: dark)').matches;
	const body = dark ? '#1b1b1a' : '#f7f5f0', ink = dark ? '#f3f1ec' : '#1b1b1a', fontFamily = `'Parkinsans Variable', ${TYPE.manrope}`;
	return {
		screen: { background: body, color: ink, fontFamily },
		body: { color: dark ? 'rgb(243 241 236 / .62)' : 'rgb(27 27 26 / .62)' },
		button: { height: 34, marginTop: 6, padding: '0 16px', border: 0, borderRadius: 17, background: ink, color: body, fontFamily, fontWeight: 600, fontSize: 13, cursor: 'pointer' },
	};
}

function ErrorFallback() {
	const { t } = useTranslation();
	const [reloading, setReloading] = React.useState(false);
	const dark = typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches === true;
	const look = NEW_INTERFACE && newLook();
	const reload = () => { setReloading(true); void reloadOrStay().then(() => setReloading(false)); };
	const label = t(reloading ? 'pwa.update.reloading' : 'error.boundary.reload');
	return (
		<div
			role="alert"
			style={{
				position: 'fixed', inset: 0, display: 'flex', flexDirection: 'column',
				alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24, textAlign: 'center',
				background: dark ? 'rgb(26, 26, 26)' : 'rgb(245, 245, 245)', color: dark ? 'rgba(255, 255, 255, 0.85)' : 'rgb(26, 26, 26)', fontFamily: TYPE.manrope, ...(look && look.screen),
			}}
		>
			<h1 style={{ fontSize: 22, fontWeight: 700, margin: 0 }}>{t('error.boundary.title')}</h1>
			<p style={{ fontSize: 14, margin: 0, maxWidth: 360, color: dark ? 'rgba(255, 255, 255, 0.40)' : 'rgb(140, 140, 140)', ...(look && look.body) }}>
				{t('error.boundary.body')}
			</p>
			{look
				? <button type="button" style={{ ...look.button, opacity: reloading ? .34 : 1 }} disabled={reloading} onClick={reload}>{label}</button>
				: <DiButton variant="brand" size="wide" disabled={reloading} onClick={reload} className="mt-2 scale-105 hover:bg-[#8a0fe0]">{label}</DiButton>}
		</div>
	);
}

export class AppErrorBoundary extends React.Component<{ children: React.ReactNode }, { failed: boolean }> {
	state = { failed: false };

	static getDerivedStateFromError() {
		return { failed: true };
	}

	componentDidCatch(error: unknown) {
		analytics.reportBoundaryError(error);
	}

	render() {
		return this.state.failed ? <ErrorFallback /> : this.props.children;
	}
}
