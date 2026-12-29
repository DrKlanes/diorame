// CINEMA's cameras in the corner, and how each one is drawn: a line and its dots, as in glyphs.tsx. Inside, the ones that look and
// go in; around them, the ones that travel.
import type { CinematicType } from '../../../../types/strataTypes';

/** How many of them, in order, in the inner row; the rest go in the outer one. */
export const INNER = 5;

export const CAMERAS: readonly { type: CinematicType; name: string; line: string }[] = [
	{ type: 'flat', name: 'bottombar.view.preset.flat', line: 'M5.5 5.5H18.5A2 2 0 0 1 20.5 7.5V16.5A2 2 0 0 1 18.5 18.5H5.5A2 2 0 0 1 3.5 16.5V7.5A2 2 0 0 1 5.5 5.5Z•12 12' },
	{ type: 'orbit', name: 'bottombar.view.preset.free', line: 'M12 7V3.3M9.7 5.3L12 3L14.3 5.3M12 17V20.7M9.7 18.7L12 21L14.3 18.7M7 12H3.3M5.3 9.7L3 12L5.3 14.3M17 12H20.7M18.7 9.7L21 12L18.7 14.3•12 12' },
	{ type: 'zoom', name: 'bottombar.view.preset.zoom', line: 'M20.5 12A8.5 8.5 0 1 1 3.5 12A8.5 8.5 0 1 1 20.5 12Z•12 12 3.6' },
	{ type: 'forward', name: 'bottombar.view.preset.forward', line: 'M4 20.5L10 10.5M20 20.5L14 10.5M12 20.5V17.5•12 5.5 2.3' },
	{ type: 'twist', name: 'bottombar.view.preset.twist', line: 'M20 12A8 8 0 1 1 17.2 5.9M17.7 2.3V6.4H13.6•12 12' },
	{ type: 'truck', name: 'bottombar.view.preset.truck', line: 'M3 12H21M6.2 8.8L3 12L6.2 15.2M17.8 8.8L21 12L17.8 15.2•12 12 2.3' },
	{ type: 'crane', name: 'bottombar.view.preset.crane', line: 'M12 3V21M8.8 6.2L12 3L15.2 6.2M8.8 17.8L12 21L15.2 17.8•12 12 2.3' },
	{ type: 'arc', name: 'bottombar.view.preset.arc', line: 'M3.5 13.5A8.9 8.9 0 0 1 20.2 12.5M20.7 8V12.9H15.9•12 18.5 2.3' },
	{ type: 'spiral', name: 'bottombar.view.preset.spiral', line: 'M12 12C12 10.2 14.9 10.4 14.9 12.7C14.9 15.6 10.9 16.3 9.2 14C7.2 11.2 9 7 12.8 6.7C17.2 6.4 20 10.3 19.2 14.5C18.3 19 13.8 21.2 9.6 20C6.4 19 4 16.3 3.6 13•12 12' },
	{ type: 'yoyo', name: 'bottombar.view.preset.yoyo', line: 'M12 2.8V11•12 16 4.5' },
	{ type: 'pulse', name: 'bottombar.view.preset.pulse', line: 'M2.8 13H7L10 5.5L14 19L16.5 13H19•20 13' },
	{ type: 'storytelling', name: 'bottombar.view.preset.storytelling', line: 'M5 16.5C5 8 10 6 12 12S19 16 19 7.5•5 17•12 12•19 7' },
];

/** What goes with any of them, around the viewfinder. */
export const FOCAL = 'M3.5 12L20 4M3.5 12L20 20•14.5 12 2.5', DISTANCE = 'M5 19L19 5M5 12.6V19H11.4M12.6 5H19V11.4', HANDHELD = 'M2.8 18C4.6 14.6 6.8 14.6 8.9 18S13.2 21.4 15.1 18S19.4 14.6 21.2 18•12 7.5 2';
