import { SPACE } from '../design-system/tokens';

// Real anchors of the fixed UI. A panel docked on the right edge lives between them: it is centred in
// that band and never taller than it, so it cannot cover the TopBar pills or the bottom bar.
const TOP_BAR_PILL_HEIGHT = 40;
const PANEL_GAP = 8;

/** The view pills, bottom left: DRAW's (guide, Formato, «Centrar vista») and CINEMA's (Formato, «Centrar vista», «Espacio»).
 *  `raised`: where CINEMA's goes when the presets row leaves it no room beside it (`useIsCameraBarNarrow`): up, beside the sliders. */
export const VIEW_PILL = { edge: 8, height: 40, raised: 56 } as const;
/** DRAW's layer pill, on the right edge, and the gap between it and what docks beside it. */
export const LAYER_PILL = { width: 40, gap: 6 } as const;

/**
 * `left` of DRAW's bottom bar and of the brush options over it, both centred on that point: the middle of the screen or, on an
 * upright tablet, as far left as it takes for the palette (240 px, 12 from the edge) not to cover its last buttons. The bar is
 * 408 px wide with every tool; at 768 px, where it fits by a hair, it keeps clear of the view pills instead.
 */
export const DRAW_BAR_LEFT = 'clamp(316px, 100% - 468px, 50%)';

/** Height of the CINEMA camera bar: one row, or two when `useIsCameraBarCompact`. */
export const CAMERA_BAR_HEIGHT = { wide: 40, compact: 88 } as const;

/** The new interface of CINEMA (newui/cinema/): its view column and how high a column of its effects stands, and the height of its
 *  corner of cameras, open, from the bottom edge. */
export const NEW_VIEW = { right: 52, bottom: 216 } as const;
export const NEW_CORNER = 213;

/**
 * `top` / `bottom` CSS values for an absolutely positioned wrapper that spans the free band on the
 * right edge. `bottomBarHeight` is the height of whatever sits at the bottom edge (a bar; 0 = none).
 * `isStandalone`: the TopBar adds the iOS safe-area inset to its top padding in an installed PWA.
 * `secondRow`: the TopBar has the animation controls in a row below (`useIsAnimationBarStacked`), for what goes under it.
 */
export function rightPanelInsets(bottomBarHeight: number, isStandalone: boolean, secondRow = false): { top: string; bottom: string } {
	const top = SPACE.edge + (TOP_BAR_PILL_HEIGHT + PANEL_GAP) * (secondRow ? 2 : 1);
	const bottom = SPACE.edge + bottomBarHeight + PANEL_GAP;
	return {
		top: isStandalone ? `calc(env(safe-area-inset-top, 0px) + ${top}px)` : `${top}px`,
		bottom: `calc(env(safe-area-inset-bottom, 0px) + ${bottom}px)`,
	};
}

/** How far down its band a window of this height sits to share the layer pill's centre, which is the screen's: never
 *  out of the band, so when what is below grows (the palette) the window gives way upwards. */
export function bandDrop(band: HTMLElement, height: number): number {
	const screen = (band.offsetParent as HTMLElement | null)?.clientHeight ?? window.innerHeight;
	return Math.max(0, Math.min(screen / 2 - band.offsetTop - height / 2, band.clientHeight - height));
}
