// Where Diorame runs (platform/types.ts). The iPad app's build takes every file of platform/web/ from platform/native/
// instead (vite.ios.config.ts); everything else imports from here and never names either folder.
export { platform } from './web/platform';
export type { Platform } from './types';
