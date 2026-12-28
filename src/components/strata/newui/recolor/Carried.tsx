import { forwardRef } from 'react';

/** The drop and the light of a colour that is being carried (carry.ts). While it is, no other contact reaches the drawing. */
export const Carried = forwardRef<HTMLDivElement>(function Carried(_, ref) {
	return (
		<div ref={ref} className="nu-carry" aria-hidden="true">
			<canvas width={0} height={0} />
			{/* It hangs over the point, (0, 0), as if about to fall. */}
			<svg width={1} height={1}><g><path d="M0-45C3-36 15-27 15-15A15 15 0 0 1-15-15C-15-27-3-36 0-45Z" /></g></svg>
		</div>
	);
});
