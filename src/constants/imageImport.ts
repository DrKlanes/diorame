// Imported pictures: limits and the files accepted. The reading itself (utils/imageImport.ts) is loaded on demand.

/** Long side a picture is brought down to on import: a decoded picture costs w × h × 4 bytes (iPad memory). */
export const IMAGE_MAX_SIDE = 2048;
/**
 * Pictures one drawing can hold: one per layer, so a 10-layer PSD fits. Each adds up
 * to ~16 MB decoded and a few MB to the .dior (whose load limit is utils/openLimit.ts).
 */
export const MAX_IMAGES = 10;
/** Also PSD (utils/psdImport.ts), whose layers come in as pictures, and SVG (utils/svgImport.ts), which comes in as shapes. */
export const IMAGE_ACCEPT = 'image/png,image/jpeg,image/webp,.psd,image/vnd.adobe.photoshop,.svg,.svgz,image/svg+xml';

export const isPictureFile = (f: File) => /^image\/(png|jpeg|webp)$/.test(f.type) || /\.(png|jpe?g|webp)$/i.test(f.name);

export const isPsdFile = (f: File) => /\.psd$/i.test(f.name) || f.type === 'image/vnd.adobe.photoshop';
