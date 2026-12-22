// The slider of the diorama viewer and of the table (v3.32.5): white over the glass of its chip. The browser's own came in blue.
import type { CSSProperties } from 'react';

type Props = { label: string; said?: string; min: number; max: number; step: number; value: number; onChange: (value: number) => void };

/** `said`: the value in words, for a screen reader. The look is `.viewer-range` in globals.css. */
export function ViewerRange({ label, said, min, max, step, value, onChange }: Props) {
	const share = Math.max(0, Math.min(1, (value - min) / (max - min)));
	return <input type="range" className="viewer-range" aria-label={label} aria-valuetext={said} title={label} min={min} max={max} step={step} value={value} onChange={e => onChange(Number(e.target.value))} style={{ '--share': share } as CSSProperties} />;
}
