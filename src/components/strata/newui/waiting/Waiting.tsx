// A wait: the owl of the logo, floating, and a short phrase. It goes on moving while the page is busy, because nothing of it is drawn then:
// its two pictures are cut from the official logo, pixel by pixel, and only CSS moves them, with transform and opacity.
// It is always the logo, whole and as it is. Never its negative, nor cut out, nor with an outline: on something dark, it goes on a blot of
// paper (docs/pictogramas.md).
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import owl from '../../../../assets/owl-wait.webp';
import shadow from '../../../../assets/owl-wait-shadow.webp';
import { swatchPath } from '../fan';
import './waiting.css';

const BLOT = swatchPath(4);
/** Kept, so that the browser does not let go of them: when a wait comes there may be no time to get them ready. */
let pictures: HTMLImageElement[] | null = null, here = false;
export function loadWaiting(): Promise<unknown> {
	pictures ??= [shadow, owl].map(src => Object.assign(new Image(), { fetchPriority: 'low', src }));
	return Promise.all(pictures.map(p => p.decode())).then(() => { here = true; }, () => { pictures = null; });
}

/** `side`, px: a small one, for a small place. `still`: what was being waited for has failed. */
export function WaitingOwl({ side, still }: { side?: number; still?: boolean }) {
	const [shown, setShown] = useState(here);
	useEffect(() => { let gone = false; if (!shown) void loadWaiting().then(() => { if (!gone) setShown(here); }); return () => { gone = true; }; }, [shown]);
	return (
		<span className="nu-wait-owl" data-small={!!side || undefined} data-still={still || undefined} style={side ? { '--side': `${side}px` } as CSSProperties : undefined} aria-hidden="true">
			{shown && (
				<>
					<svg viewBox="-1.05 -1.05 2.1 2.1"><path d={BLOT} /></svg>
					<img className="nu-wait-shadow" src={shadow} alt="" draggable={false} />
					<img src={owl} alt="" draggable={false} />
				</>
			)}
		</span>
	);
}

type Props = { title: string; /** A second line, for a wait that is long. */ hint?: string | null; still?: boolean; children?: ReactNode };
export function Waiting({ title, hint, still, children }: Props) {
	return (
		<div className="nu-wait">
			<WaitingOwl still={still} />
			<div role="status" aria-live="polite"><p>{title}</p><small>{hint}</small></div>
			{children}
		</div>
	);
}
