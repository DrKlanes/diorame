import type { ToolType } from '../../../types/strataTypes';

/** Where the ink shows through the drawing of the blob and the brush: the outline of their heads, traced from the drawing. */
export const INK_SHAPE: Partial<Record<ToolType, string>> = {
	blob: 'M42.6 0.2L46.6 0.8L51.2 2.2L54.9 4.2L58.1 6.8L61.5 10.2L64.6 14.8L67 19.8L68.6 26.2L68.9 32.2L68.4 35.2L67 39.2L65 42.8L61.6 46.2L58.1 48.8L53.5 50.8L50.2 51.8L34.5 52L30.5 51L25.6 49L22.1 46.5L19.6 44L17.2 40.5L15.9 37L15.1 33.5L14.9 28L15.4 24.5L16.2 21L17.6 17.5L20.1 13L22.4 10L26.4 6L29.9 3.5L32.8 2L38 0.5Z',
	brush: 'M42.1 1.4L42.6 4.9L43.8 9.4L45.8 14.9L51 26.9L52.9 31.9L54.1 35.9L54.6 38.9L55.4 41.4L55.6 47.9L55.1 49.9L53.5 52.9L51.5 54.9L49 56.4L35.2 56.4L32.1 54.4L30 51.9L28.6 48.4L28.6 43.4L30.1 36.4L31.2 32.9L36.9 19.9L40 11.9L41.6 5.4L42 1.4Z',
};
