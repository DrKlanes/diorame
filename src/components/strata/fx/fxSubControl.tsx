// The pieces the FX rows share (out of FXRow.tsx in v3.30, moved as they were, when the DoF block went to DofControls.tsx).
import React, { ReactNode } from 'react';
import { T, TYPE, dk } from '../../../design-system/tokens';

// Shields a nested control from the outer row <button>'s onClick — otherwise
// interacting with it would also toggle the row collapsed. Every DiMiniSlider
// wrapper below ALSO needs onMouseDown={stopProp}, not just onClick/onPointerDown:
// the outer button's onMouseDown calls preventDefault() (v3.17.21, so the button
// itself never retains focus), and preventDefault() on a mousedown anywhere in the
// bubble chain cancels the range input's OWN native drag-to-set-value behavior —
// with mouse only; pointerdown/touch never fire a mousedown at all, which is why
// dragging with Pencil or a finger was never affected (v3.17.43 regression fix).
// DiSegmentControl and the DiActionButton chevrons don't need it: they're
// immediate-action clicks, not drags, and a cancelled mousedown default doesn't
// stop the click that follows on mouseup.

export const stopProp = (e: React.MouseEvent | React.PointerEvent) => e.stopPropagation();

export const formatZPlane = (v: number): string => {
	const rounded = Math.round(v);
	if (Math.abs(rounded) < 25) return '0 px';
	const sign = rounded > 0 ? '+' : '-';
	return `${sign}${Math.abs(rounded)} px`;
};

// ── Sub-control block ────────────────────────────────────────────────
type SubControlBlockProps = {
	label: string;
	value: string;
	dark: boolean;
	children: ReactNode;
	accentColor: string;
};

export function SubControlBlock({ label, value, dark, children, accentColor }: SubControlBlockProps) {
	return (
		<div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
			<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
				<span style={{
					fontFamily: TYPE.numericValue.family,
					fontWeight: TYPE.numericValue.weight,
					fontSize: TYPE.numericValue.size,
					color: dk(dark, T.muted, T.textDarkMuted),
					letterSpacing: '0.05em',
				}}>
					{label}
				</span>
				<span style={{
					fontFamily: TYPE.numericValue.family,
					fontWeight: TYPE.numericValue.weight,
					fontSize: TYPE.numericValue.size,
					color: accentColor,
				}}>
					{value}
				</span>
			</div>
			{children}
		</div>
	);
}

