// The pictograms of the family in the panels that are still today's (design-system/Ico.tsx): the ones that mean the same as one of
// today's icons take its place. An icon that is not here has no pictogram yet, and stays (docs/pictogramas.md).
import { setPictures } from '../../../design-system/Ico';
import { Icon, type GlyphName } from './glyphs';

const SAME: Record<string, GlyphName> = {
	x: 'close', undo: 'undo', redo: 'redo', export: 'export', save: 'save', eye: 'eye', 'eye-off': 'eyeOff', 'hide-ui': 'eyeOff', layers: 'layers', espacio: 'layers',
	duplicate: 'copy', copy: 'copy', paste: 'paste', 'layer-image': 'image', image: 'image', 'merge-down': 'merge', trash: 'trash', 'arrow-up': 'up', 'arrow-down': 'down',
	plus: 'plus', 'plus-layer': 'plus', lock: 'lock', unlock: 'unlock', pin: 'pin', 'pin-off': 'pin', info: 'info', globe: 'language', kofi: 'cup',
	guide: 'guide', 'format-frame': 'format', symmetry: 'symmetry', smooth: 'smooth', organic: 'organic', 'quick-shape': 'shapes', 'quick-shape-perfect': 'perfect',
	'draw-behind': 'behind', 'draw-inside': 'inside', 'line-tapered': 'tapered', 'line-uniform': 'uniform', 'line-ink': 'ink', 'line-ink-clean': 'cleanInk',
	'align-left': 'left', 'align-center': 'center', 'align-right': 'right', 'ctrl-focal': 'FOCAL', 'ctrl-distance': 'DISTANCE', 'ctrl-handshake': 'HANDHELD', 'ctrl-spacing': 'SPACING',
	'fx-grain': 'grain', 'fx-grunge': 'grunge', 'fx-riso': 'riso', 'fx-vignette': 'vignette', 'fx-chroma': 'chromaticAberration', 'fx-distortion': 'distortion',
	'fx-glow': 'glow', 'fx-dof': 'dof', 'fx-fog': 'fog', 'fx-particles': 'particles', 'fx-wiggle': 'wiggle', 'fx-living-ink': 'livingInk', 'fx-pixel': 'pixelArt', 'fx-super-riso': 'superRiso',
	camera: 'capture', record: 'video', timelapse: 'timelapse', film: 'sequence', bounce: 'gif', svg: 'svg', check: 'done',
	play: 'play', pause: 'pause', 'frame-back': 'frameBack', 'frame-fwd': 'frameNext', 'anim-loop': 'loop', 'anim-pingpong': 'pingpong', onion: 'onion',
};
/** In every panel they are as large as in the bars, but for closing one. */
const SMALL = new Set(['x']);

export const hangPictures = () => setPictures(name => (SAME[name] ? <Icon name={SAME[name]} size={SMALL.has(name) ? 18 : 22} /> : null));
