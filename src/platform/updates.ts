// The registration of the service worker and its «new version» signal (components/PwaUpdatePrompt.tsx). Apart from
// platform/index.ts because the web's side is a module only Vite's PWA plugin provides: a test that imports the
// platform must not need it.
export { useRegisterSW } from './web/updates';
