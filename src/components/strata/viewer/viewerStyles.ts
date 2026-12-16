// The diorama viewer's buttons (v3.31.49: out of DioramaViewer.tsx, shared with «Enviar al móvil», send/).
import type { CSSProperties } from 'react';

export const CHIP: CSSProperties = {
	display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 44, padding: '0 16px', border: 0,
	borderRadius: 999, font: "600 14px 'Manrope', system-ui, sans-serif", color: '#fff', background: 'rgba(20,20,20,0.72)',
	backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)', cursor: 'pointer',
};
export const ROUND: CSSProperties = { ...CHIP, width: 44, padding: 0 };
export const SOLID: CSSProperties = { ...CHIP, color: '#111', background: '#fff' };
/** A message with buttons under it, in the middle of the picture. */
export const CARD: CSSProperties = {
	display: 'flex', flexDirection: 'column', gap: 12, width: '100%', maxWidth: 340, padding: 20, borderRadius: 24, boxSizing: 'border-box',
	font: "500 14px/1.45 'Manrope', system-ui, sans-serif", color: '#fff', background: 'rgba(20,20,20,0.92)',
	backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)', textAlign: 'left',
};
