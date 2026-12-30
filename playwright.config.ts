// End-to-end tests: they open the BUILT app in a real browser and use it as a person would (e2e/). `npm run build` first,
// then `npm run e2e`. They run in CI on every pull request and before every deploy (.github/workflows/checks.yml).
import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;

export default defineConfig({
	testDir: 'e2e',
	fullyParallel: true,
	forbidOnly: !!process.env.CI,
	retries: process.env.CI ? 1 : 0,
	workers: 2,
	// The gradient tests draw long strokes point by point: over a minute each on a machine without a GPU.
	timeout: 180_000,
	// The machines of GitHub are not all as fast: what takes one second here can take ten there.
	expect: { timeout: 30_000 },
	reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
	use: {
		...devices['Desktop Chrome'],
		baseURL: `http://localhost:${PORT}`,
		viewport: { width: 1366, height: 900 },
		locale: 'es-ES',
		// The service worker would answer with a cached build.
		serviceWorkers: 'block',
		trace: 'retain-on-failure',
	},
	webServer: {
		command: `npx vite preview --port ${PORT} --strictPort --open false`,
		url: `http://localhost:${PORT}`,
		reuseExistingServer: !process.env.CI,
	},
});
