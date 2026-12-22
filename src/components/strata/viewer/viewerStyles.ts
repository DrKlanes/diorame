// The diorama viewer's buttons (v3.31.49: out of DioramaViewer.tsx, shared with «Enviar al móvil», send/).
import type { CSSProperties } from 'react';
import { BLUR, RADIUS, T, TYPE } from '../../../design-system/tokens';

export const CHIP: CSSProperties = {
	display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 44, padding: '0 16px', border: 0,
	borderRadius: 999, font: `600 14px ${TYPE.manrope}`, color: T.white, background: T.viewer.glass,
	backdropFilter: BLUR.viewer, WebkitBackdropFilter: BLUR.viewer, cursor: 'pointer',
};
export const ROUND: CSSProperties = { ...CHIP, width: 44, padding: 0 };
export const SOLID: CSSProperties = { ...CHIP, color: T.viewer.ink, background: T.white };
/** The other button of a card, next to the white one. */
export const RAISED: CSSProperties = { ...CHIP, background: T.viewer.raised };
/** Where a card goes: the middle, and in a window shorter than the card all of it can be scrolled to. */
export const CARD_ROOM: CSSProperties = { position: 'absolute', inset: 0, display: 'flex', padding: 16, overflow: 'auto' };
/** A message with buttons under it, in the middle of the picture. */
export const CARD: CSSProperties = {
	margin: 'auto', display: 'flex', flexDirection: 'column', gap: 12, width: '100%', maxWidth: 340, padding: 20, borderRadius: RADIUS.modal, boxSizing: 'border-box',
	font: `500 14px/1.45 ${TYPE.manrope}`, color: T.white, background: T.viewer.card,
	backdropFilter: BLUR.viewer, WebkitBackdropFilter: BLUR.viewer, textAlign: 'left',
};
/** A choice inside a card, on and off: quieter than its white button. */
export const CHOSEN: CSSProperties = { ...RAISED, padding: '0 14px 0 12px', fontSize: 13, boxShadow: `inset 0 0 0 1.5px ${T.white}` };
export const UNCHOSEN: CSSProperties = { ...CHOSEN, boxShadow: 'none', opacity: 0.55 };
/** The small print of a card. */
export const SMALL: CSSProperties = { margin: 0, fontSize: 12.5, lineHeight: '18px', opacity: 0.72 };
