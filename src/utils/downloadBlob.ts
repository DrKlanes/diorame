import { platform } from '../platform';

/**
 * Hands a file made by the app to the user: every export and every .dior with no file to write over goes through
 * here. How it goes out is the platform's (platform/types.ts): on the web, a download through a hidden anchor
 * (platform/web/platform.ts, with the iPadOS WebKit rules that pattern obeys).
 */
export function downloadBlob(blob: Blob, filename: string): void {
	platform.output.deliver(blob, filename);
}
