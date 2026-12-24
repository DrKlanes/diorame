// The pieces the FX rows share (FXRow.tsx, DofControls.tsx, LivingInkControls.tsx).
import React, { ReactNode } from 'react';
import { Ico, DiMiniSlider, DiSegmentControl } from '../../../design-system';
import { T, TYPE, RADIUS, dk } from '../../../design-system/tokens';

// Shields a nested control from the outer row <button>'s onClick — otherwise
// interacting with it would also toggle the row collapsed. The slider's
// wrapper (RowSlider) ALSO needs onMouseDown={stopProp}, not just onClick/onPointerDown:
// the outer button's onMouseDown calls preventDefault() (so the button
// itself never retains focus), and preventDefault() on a mousedown anywhere in the
// bubble chain cancels the range input's OWN native drag-to-set-value behavior —
// with mouse only; pointerdown/touch never fire a mousedown at all, which is why
// dragging with Pencil or a finger is not affected.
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

/** The first line of an expanded row: icon, name and, where the row has one main value, that value. */
export function RowHeader({ iconName, label, value, accentColor }: { iconName: string; label: string; value?: ReactNode; accentColor: string }) {
	return (
		<div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
			<Ico name={iconName} size={16} color={accentColor} />
			<span style={{ flex: 1, fontFamily: TYPE.controlLabel.family, fontWeight: TYPE.controlLabel.weight, fontSize: TYPE.controlLabel.size, color: accentColor }}>
				{label}
			</span>
			{value !== undefined && (
				<span style={{ fontFamily: TYPE.numericValue.family, fontWeight: TYPE.numericValue.weight, fontSize: TYPE.numericValue.size, color: accentColor }}>
					{value}
				</span>
			)}
		</div>
	);
}

/** A slider inside a row. `centreTick`: a mark at its middle, in that colour, for a value that goes both ways. */
export function RowSlider({ centreTick, ...slider }: React.ComponentProps<typeof DiMiniSlider> & { centreTick?: string }) {
	return (
		<div onPointerDown={stopProp} onClick={stopProp} onMouseDown={stopProp} style={centreTick ? { position: 'relative' } : undefined}>
			<DiMiniSlider {...slider} />
			{centreTick && <div style={{ position: 'absolute', left: 'calc(50% - 0.5px)', top: 5, height: 4, width: 1, backgroundColor: centreTick, opacity: 0.4, pointerEvents: 'none' }} />}
		</div>
	);
}

/** A choice inside a row. `groupLabel`: its name for a screen reader. */
export function RowSegment<V extends string | number>({ groupLabel, ...segment }: React.ComponentProps<typeof DiSegmentControl<V>> & { groupLabel?: string }) {
	return (
		<div role={groupLabel ? 'radiogroup' : undefined} aria-label={groupLabel} onPointerDown={stopProp} onClick={stopProp}
			style={{ borderRadius: RADIUS.segmentSmall + 2, overflow: 'hidden', background: dk(segment.dark, T.white, T.panelDarkOpaque) }}>
			<DiSegmentControl<V> small {...segment} />
		</div>
	);
}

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

