// The iPad app has no service worker (docs/ipad-app.md): its files travel inside the app and a new version comes from
// the App Store. The namesake of platform/web/updates.ts: nothing is registered, nothing is ever waiting, and no update
// toast shows.
const off: [boolean, (value: boolean) => void] = [false, () => {}];

export function useRegisterSW(_options?: unknown) {
	return {
		needRefresh: off,
		offlineReady: off,
		updateServiceWorker: (_reload?: boolean) => Promise.resolve(),
	};
}
