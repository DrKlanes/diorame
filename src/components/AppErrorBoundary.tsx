import React from 'react';
import { analytics } from '../analytics/analytics';
import { useTranslation } from '../i18n';
import { DiButton } from '../design-system/DiButton';
import { TYPE } from '../design-system/tokens';
import { reloadOrStay } from '../utils/reloadFresh';

// Error boundary raíz. Ante un error de render: `exception` con fatal: true y una pantalla
// mínima. NO toca el autoguardado (vive en IndexedDB y este componente no lo lee ni lo escribe): tras
// recargar, el modal de bienvenida ofrece «Continuar trabajo anterior». El tema sale de
// prefers-color-scheme (el estado del tema vive en el reducer, que es justo lo que pudo romperse).
// «Recargar» activates a newer version first if there is one (`reloadFresh`). A plain reload brings back the
// precached shell, the same version that has just failed, and this screen has no update toast to get out of it.

function ErrorFallback() {
	const { t } = useTranslation();
	const [reloading, setReloading] = React.useState(false);
	const dark = typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches === true;
	return (
		<div
			role="alert"
			style={{
				position: 'fixed', inset: 0, display: 'flex', flexDirection: 'column',
				alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24, textAlign: 'center',
				background: dark ? 'rgb(26, 26, 26)' : 'rgb(245, 245, 245)', color: dark ? 'rgba(255, 255, 255, 0.85)' : 'rgb(26, 26, 26)', fontFamily: TYPE.manrope,
			}}
		>
			<h1 style={{ fontSize: 22, fontWeight: 700, margin: 0 }}>{t('error.boundary.title')}</h1>
			<p style={{ fontSize: 14, margin: 0, maxWidth: 360, color: dark ? 'rgba(255, 255, 255, 0.40)' : 'rgb(140, 140, 140)' }}>
				{t('error.boundary.body')}
			</p>
			<DiButton variant="brand" size="wide" disabled={reloading} onClick={() => { setReloading(true); void reloadOrStay().then(() => setReloading(false)); }} className="mt-2 scale-105 hover:bg-[#8a0fe0]">
				{t(reloading ? 'pwa.update.reloading' : 'error.boundary.reload')}
			</DiButton>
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
