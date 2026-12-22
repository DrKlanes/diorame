// The iPad app has no service worker (docs/ipad-app.md): its files travel inside the app and a new version comes from
// the App Store. This stands in for `virtual:pwa-register/react` in the iOS build (vite.ios.config.ts), where the PWA
// plugin does not run: nothing is registered, nothing is ever waiting, and no update toast shows.
const off: [boolean, (value: boolean) => void] = [false, () => {}];

export function useRegisterSW(_options?: unknown) {
	return {
		needRefresh: off,
		offlineReady: off,
		updateServiceWorker: (_reload?: boolean) => Promise.resolve(),
	};
}
