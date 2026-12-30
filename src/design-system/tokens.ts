// Design System Tokens — Diorame v2
// Single source of truth for all UI visual values.
// With the new interface on (utils/newInterface.ts), the colours, the type and the boxes are its ink and paper (docs/pictogramas.md);
// with it off, `inNew` changes nothing.
import { NEW_INTERFACE } from '../utils/newInterface';

type Loose<O> = { readonly [K in keyof O]: O[K] extends string ? string : O[K] extends number ? number : O[K] };
const inNew = <O extends object>(today: O, news: Partial<Loose<O>>): Loose<O> => (NEW_INTERFACE ? { ...today, ...news } : today) as Loose<O>;
const INK = 'var(--nu-ink)', GREY = 'var(--nu-grey)', SOFT = 'var(--nu-soft)', WASH = 'var(--nu-wash)', BODY = 'var(--nu-body)';

// ──────────────────────────────────────────────────────────────────
// Layer 1: Raw values (no contextual)
// ──────────────────────────────────────────────────────────────────
export const T = inNew({
	// Brand
	purple:      'rgb(154, 15, 249)',
	purple10:    'rgba(154, 15, 249, 0.10)',
	purple20:    'rgba(154, 15, 249, 0.22)',
	purpleLight: 'rgb(196, 130, 255)',
	/** What is written on it. */
	onPurple:    'rgb(255, 255, 255)',

	// Light mode base
	dark:   'rgb(26, 26, 26)',
	border: 'rgb(212, 212, 212)',
	muted:  'rgb(140, 140, 140)',
	light:  'rgb(245, 245, 245)',
	white:  'rgb(255, 255, 255)',

	// Dark mode base
	panelDark:        'rgba(28, 25, 36, 0.92)',
	panelDarkOpaque:  'rgb(28, 25, 36)',
	borderDark:       'rgba(255, 255, 255, 0.10)',
	textDark:         'rgba(255, 255, 255, 0.85)',
	textDarkMuted:    'rgba(255, 255, 255, 0.40)',
	textDarkSubtle:   'rgba(255, 255, 255, 0.30)',
	hoverDark:        'rgba(255, 255, 255, 0.07)',
	hoverDarkStrong:  'rgba(255, 255, 255, 0.10)',
	tabBgDark:        'rgba(255, 255, 255, 0.06)',
	tabActiveDark:    'rgba(255, 255, 255, 0.10)',
	trackDark:        'rgba(255, 255, 255, 0.08)',
	scrollbarDark:    'rgba(0, 0, 0, 0.15)',

	// Stage (outside canvas) — always this regardless of dark mode
	stage: '#0e0e0e',
	// The light stage of the Super Riso Lab (its page behind the sheet): the canvas wait's veil in light mode; dark uses `stage`
	stageLight: '#d9d9d7',

	// DiInkLoader: the Lab's misregistration sheet (#dioLoad) — paper, three riso inks and the sheet's shadows
	loader: {
		paper:       '#f3eee4',
		inkPink:     '#ff48b0',
		inkBlue:     '#0078bf',
		inkYellow:   '#ffe800',
		shadow:      '0 8px 32px rgba(0,0,0,.16)',
		shadowDark:  '0 12px 50px rgba(0,0,0,.65)',
		sheen:       'rgba(255,255,255,.35)',
	},

	// The diorama viewer and «Enviar al móvil»: dark glass over the drawing, the same in both themes
	viewer: {
		glass:    'rgba(20, 20, 20, 0.72)',     // buttons over the picture
		card:     'rgba(20, 20, 20, 0.92)',     // a message, or a panel
		raised:   'rgba(255, 255, 255, 0.16)',  // a second button on a card
		track:    'rgba(255, 255, 255, 0.20)',  // a progress bar's empty part
		backdrop: 'rgba(0, 0, 0, 0.50)',        // behind a panel
		ink:      '#111',                       // the text of the white button
		trace:    'rgb(154, 15, 249)',          // «here I am» (viewer/MotionTrace.tsx), and its gleam
		gleam:    'rgb(196, 130, 255)',
	},

	// Danger / Destructive
	danger:          'rgb(220, 38, 38)',
	dangerDark:      'rgb(248, 113, 113)',
	dangerHover:     'rgb(185, 28, 28)',
	dangerHoverDark: 'rgb(252, 165, 165)',

	// Warning / Amber
	warning:         '#F59E0B',
	warningDark:     '#FBBF24',
} as const, {
	purple: INK, purple10: WASH, purple20: WASH, purpleLight: INK, onPurple: BODY,
	dark: INK, border: SOFT, muted: GREY, light: WASH, white: '#f7f5f0',
	panelDark: BODY, panelDarkOpaque: BODY, borderDark: SOFT, textDark: INK, textDarkMuted: GREY, textDarkSubtle: GREY,
	hoverDark: WASH, hoverDarkStrong: WASH, tabBgDark: WASH, tabActiveDark: WASH, trackDark: SOFT,
	danger: INK, dangerDark: INK, dangerHover: INK, dangerHoverDark: INK,
});

// ──────────────────────────────────────────────────────────────────
// Backdrop blur values (separate from color tokens)
// ──────────────────────────────────────────────────────────────────
/** Behind a choice inside a box: in the new interface, the box itself, that nothing covers. */
export const SEGMENT_BACK = (dark: boolean) => (NEW_INTERFACE ? 'none' : dk(dark, T.white, T.panelDarkOpaque));

export const BLUR = inNew({
	default: 'blur(12px)',
	viewer:  'blur(8px)',   // the diorama viewer's glass: over a picture that moves
	veil:    'blur(8px)',   // behind a question
}, { default: 'none', veil: 'none' });

/** Behind a question. */
export const veil = (dark: boolean) => (NEW_INTERFACE ? 'var(--nu-veil)' : dark ? 'rgba(0,0,0,0.55)' : 'rgba(0,0,0,0.32)');
/** The line of a box; in the new interface its edge is outside (SHADOW). */
export const boxLine = (dark: boolean) => (NEW_INTERFACE ? 'none' : `1px solid ${dark ? T.borderDark : T.border}`);

// ──────────────────────────────────────────────────────────────────
// Layer 2: Typography
// ──────────────────────────────────────────────────────────────────
const PARKINSANS = "'Parkinsans Variable', sans-serif";
export const TYPE = inNew({
	manrope: "'Manrope', sans-serif",
	sora:    "'Sora', sans-serif",

	panelHeader:   { family: "'Manrope', sans-serif", weight: 700, size: 10, letterSpacing: '0.1em', textTransform: 'uppercase' as const },
	/** Of a panel or a window. */
	title:         { family: "'Manrope', sans-serif", weight: 700, size: 10, letterSpacing: '0.1em', textTransform: 'uppercase' as const },
	controlLabel:  { family: "'Manrope', sans-serif", weight: 600, size: 11 },
	toolName:      { family: "'Manrope', sans-serif", weight: 600, size: 11 },
	numericValue:  { family: "'Sora', sans-serif",    weight: 600, size: 10 },
	badge:         { family: "'Sora', sans-serif",    weight: 700, size: 9  },
	fileName:      { family: "'Manrope', sans-serif", weight: 600, size: 13 },
}, {
	panelHeader:   { family: PARKINSANS, weight: 500, size: 12, letterSpacing: '0', textTransform: 'none' as never },
	title:         { family: PARKINSANS, weight: 600, size: 15, letterSpacing: '0', textTransform: 'none' as never },
	controlLabel:  { family: PARKINSANS, weight: 600, size: 13 },
	toolName:      { family: PARKINSANS, weight: 600, size: 13 },
	numericValue:  { family: PARKINSANS, weight: 500, size: 12 },
	badge:         { family: PARKINSANS, weight: 600, size: 11 },
	fileName:      { family: PARKINSANS, weight: 600, size: 14 },
});

// ──────────────────────────────────────────────────────────────────
// Layer 3: Spacing & Layout
// ──────────────────────────────────────────────────────────────────
export const SPACE = inNew({
	edge:       12,  // Screen edge margin
	iconGap:     2,  // Between icon buttons
	vsepMargin:  6,  // VSep horizontal margin
	fxRowGap:    3,
	swatchGap:   3,
}, { edge: 10 });

/** An icon button; the choices written side by side, and small; the action of a question; the row with the title of a window. */
export const SIZE = inNew({ key: 30, segment: 22, segmentSmall: 18, action: 36, actionLarge: 44, row: 30 }, { key: 32, segment: 34, segmentSmall: 34, action: 34, actionLarge: 34, row: 38 });

// ──────────────────────────────────────────────────────────────────
// Layer 4: Border radius
// ──────────────────────────────────────────────────────────────────
export const RADIUS = inNew({
	pill:                24,
	/** The bars, 40 px high. */
	bar:                 24,
	panel:               20,
	panelFx:             18,
	panelFxCollapsed:    22,
	iconBtn:              9,
	modeBtn:             18,
	segment:              6,
	segmentSmall:         4,
	segmentItem:          6,
	segmentItemSmall:     4,
	layerThumb:           7,
	fxRow:               10,
	modal:               24,
}, { pill: 17, bar: 16, panel: 16, panelFx: 16, panelFxCollapsed: 16, iconBtn: 15, modal: 16, segment: 17, segmentSmall: 17, segmentItem: 17, segmentItemSmall: 17 });

// ──────────────────────────────────────────────────────────────────
// Layer 5: Box shadows
// ──────────────────────────────────────────────────────────────────
export const SHADOW = inNew({
	surface:   '0 2px 16px rgba(0,0,0,0.09), 0 1px 3px rgba(0,0,0,0.06)',
	modal:     '0 24px 64px -16px rgba(0,0,0,0.24), 0 8px 24px -8px rgba(0,0,0,0.16)',
	modalDark: '0 24px 64px -16px rgba(0,0,0,0.6), 0 0 0 1px rgba(255,255,255,0.04)',
	knob:      '0 1px 3px rgba(0,0,0,0.25)',   // the Formato handles' knobs
}, { surface: '0 0 0 .75px var(--nu-edge)', modal: '0 0 0 .75px var(--nu-edge)', modalDark: '0 0 0 .75px var(--nu-edge)', knob: 'none' });

// ──────────────────────────────────────────────────────────────────
// Layer 6: Z-index scale
// ──────────────────────────────────────────────────────────────────
export const Z_INDEX = {
	canvasWait:     20,   // the canvas wait's veil: over the canvas (and the playback blocker at 1), under every panel (≥ 50)
	formatHandles:  55,   // the Formato handles, only while editing: over the side panels (50), under the bars' overlays (60)
	formatBar:      60,   // the Formato handles' bar: the bars' overlays level, over the handles (55)
	takePill:      110,   // the «Grabar toma» pill: over the bars and ShowUIButton (100), under onboarding
	onboarding:    800,
	toast:         900,
	popover:       950,
	viewer:        990,   // the diorama viewer: over the editor and its popovers, under the questions and the drop hint
	modalBackdrop: 999,
	modal:        1000,
	tooltip:      1100,   // over everything: a tooltip is never behind the panel, popover or modal next to its button
} as const;

// ──────────────────────────────────────────────────────────────────
// Helper: dk(dark, lightVal, darkVal)
// Returns lightVal when dark=false, darkVal when dark=true.
// Usage: style={{ color: dk(dark, T.dark, T.textDark) }}
// ──────────────────────────────────────────────────────────────────
export function dk<L, D>(dark: boolean, lightVal: L, darkVal: D): L | D {
	return dark ? darkVal : lightVal;
}
