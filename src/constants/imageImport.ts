// Imported pictures (v3.30.0): limits and the files accepted. The reading itself (utils/imageImport.ts) is loaded on demand.

/** Long side a picture is brought down to on import: a decoded picture costs w × h × 4 bytes (iPad memory). */
export const IMAGE_MAX_SIDE = 2048;
/**
 * Pictures one drawing can hold: one per layer (6 until v3.30.7, raised by Moisés so a 10-layer PSD fits). Each adds up
 * to ~16 MB decoded and a few MB to the .dior (whose load limit is 150 MB since v3.30.7).
 */
export const MAX_IMAGES = 10;
/** v3.30.7: also PSD (utils/psdImport.ts), whose layers come in as pictures. */
export const IMAGE_ACCEPT = 'image/png,image/jpeg,image/webp,.psd,image/vnd.adobe.photoshop';

export const isPictureFile = (f: File) => /^image\/(png|jpeg|webp)$/.test(f.type) || /\.(png|jpe?g|webp)$/i.test(f.name);
