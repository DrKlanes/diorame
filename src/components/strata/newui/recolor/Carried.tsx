import { forwardRef } from 'react';

const BODY = 'M1.8 -41.6C3.1 -35.6 7.7 -30.6 11.7 -25.3C15.2 -20.7 17.2 -16.5 16.3 -11.4C15 -4 8.1 0.2 0.2 0C-8.6 -0.2 -15.6 -5.3 -16.3 -13C-16.7 -18.7 -13.6 -22.9 -9.9 -27.3C-6.2 -31.7 -3.7 -35.6 -2.9 -41.1C-2.4 -43.8 1.1 -44.2 1.8 -41.6Z';
const LIGHT = 'M-10.4 -14.6C-10 -10.6 -7.6 -7.9 -4.6 -6.7';

/** The drop and the light of a colour that is being carried (carry.ts). While it is, no other contact reaches the drawing. */
export const Carried = forwardRef<HTMLDivElement>(function Carried(_, ref) {
	return (
		<div ref={ref} className="nu-carry" aria-hidden="true">
			<canvas width={0} height={0} />
			{/* It hangs over the point, (0, 0), as if about to fall. The paper around it, its line and its colour, and the shine. */}
			<svg width={1} height={1}><g><path d={BODY} /><path d={BODY} /><path d={LIGHT} /></g></svg>
		</div>
	);
});
