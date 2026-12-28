import { useLayoutEffect, useRef, type ReactNode } from 'react';

/** With the new interface on (utils/newInterface.ts), the chosen mode is marked by a pill that travels from one button to the
 *  other. The pill is placed by CSS, measured on the pressed button. */
export function TravellingPill({ dark, children }: { dark: boolean; children: ReactNode }) {
	const boxRef = useRef<HTMLDivElement>(null), pillRef = useRef<HTMLSpanElement>(null);
	useLayoutEffect(() => {
		const box = boxRef.current!, pill = pillRef.current!;
		const put = () => {
			const on = box.querySelector<HTMLElement>('[aria-pressed=true]');
			if (!on) return;
			const placed = pill.style.width !== '';
			pill.style.width = `${on.offsetWidth}px`;
			pill.style.transform = `translateX(${on.offsetLeft}px)`;
			if (!placed) { void pill.offsetWidth; pill.style.transition = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'none' : 'transform .26s cubic-bezier(.3,.8,.3,1), width .26s cubic-bezier(.3,.8,.3,1)'; }
		};
		put();
		const watch = new ResizeObserver(put);
		watch.observe(box);
		return () => watch.disconnect();
	});
	return (
		<div ref={boxRef} style={{ position: 'relative', isolation: 'isolate', display: 'flex', alignItems: 'center', gap: 6 }}>
			<span ref={pillRef} aria-hidden="true" style={{ position: 'absolute', zIndex: -1, left: 0, top: 0, height: '100%', borderRadius: 15, background: dark ? '#f3f1ec' : '#1b1b1a' }} />
			{children}
		</div>
	);
}
