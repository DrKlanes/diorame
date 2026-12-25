import { isTablet } from './isTablet';

// Largest .dior this device opens. Ten imported pictures can pass 50 MB on their own (a photo is ~5 MB as base64 PNG), and
// merging layers makes room for more. On a computer 400 MB: past ~512 MB the browser cannot even write the text of the file.
// On a tablet, which has far less memory, 150 MB.
export const openLimitMB = (): number => (isTablet() ? 150 : 400);
export const tooBigToOpen = (bytes: number): boolean => bytes > openLimitMB() * 1024 * 1024;
