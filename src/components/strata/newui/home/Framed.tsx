// A picture with the outline of the family (frame.ts). The video has a line of ink; the sheet that is open, a ring around it.
import type { ReactNode } from 'react';
import { frame } from './frame';
import { useAside } from './useAside';

const RING = 4;

export function Framed({ w, h, radius, line, ring, children }: { w: number; h: number; radius: number; line?: boolean; ring?: boolean; children: ReactNode }) {
	const d = frame(w, h, radius);
	return (
		<div className="nu-framed" style={{ width: w, height: h }}>
			<div style={{ clipPath: `path("${d}")` }}>{children}</div>
			{line && <svg width={w} height={h} aria-hidden="true"><path d={d} strokeWidth={1.7} /></svg>}
			{ring && <svg width={w + 2 * RING} height={h + 2 * RING} style={{ left: -RING, top: -RING }} aria-hidden="true"><path d={frame(w + 2 * RING, h + 2 * RING, radius + RING)} strokeWidth={2} /></svg>}
		</div>
	);
}

/** The tour's video (modals/TourModalV2.tsx): what fits between the sides of its box, with the interface aside as in the welcome. */
export function TourFrame({ children }: { children: ReactNode }) {
	useAside(true);
	return <Framed w={608} h={342} radius={18} line>{children}</Framed>;
}
