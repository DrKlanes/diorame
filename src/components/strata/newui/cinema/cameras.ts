// CINEMA's cameras in the corner, with the pictogram of its key. Inside, the ones that look and go in; around them, the ones
// that travel.
import type { CinematicType } from '../../../../types/strataTypes';
import type { GlyphName } from '../glyphs';

/** How many of them, in order, in the inner row; the rest go in the outer one. */
export const INNER = 5;

export const CAMERAS: readonly { type: CinematicType & GlyphName; name: string }[] = [
	{ type: 'flat', name: 'bottombar.view.preset.flat' },
	{ type: 'orbit', name: 'bottombar.view.preset.free' },
	{ type: 'zoom', name: 'bottombar.view.preset.zoom' },
	{ type: 'forward', name: 'bottombar.view.preset.forward' },
	{ type: 'twist', name: 'bottombar.view.preset.twist' },
	{ type: 'truck', name: 'bottombar.view.preset.truck' },
	{ type: 'crane', name: 'bottombar.view.preset.crane' },
	{ type: 'arc', name: 'bottombar.view.preset.arc' },
	{ type: 'spiral', name: 'bottombar.view.preset.spiral' },
	{ type: 'yoyo', name: 'bottombar.view.preset.yoyo' },
	{ type: 'pulse', name: 'bottombar.view.preset.pulse' },
	{ type: 'storytelling', name: 'bottombar.view.preset.storytelling' },
];
