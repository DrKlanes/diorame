// A wait: the owl of the logo, on the paper, and a short phrase. It goes on moving while the page is busy, because nothing of it is drawn
// then: its pictures are made beforehand (tools/icono-lechuza/espera.mjs) and only CSS moves them, with transform and opacity. The cloth
// fills with the grain of the brand from the shoulders down as the owl rises, and lets it go as it comes down.
import { useEffect, useState, type ReactNode } from 'react';
import one from '../../../../assets/owl-wait-grain-1.webp';
import two from '../../../../assets/owl-wait-grain-2.webp';
import three from '../../../../assets/owl-wait-grain-3.webp';
import four from '../../../../assets/owl-wait-grain-4.webp';
import five from '../../../../assets/owl-wait-grain-5.webp';
import paper from '../../../../assets/owl-wait-paper.webp';
import shadow from '../../../../assets/owl-wait-shadow.webp';
import solid from '../../../../assets/owl-wait-solid.webp';
import './waiting.css';

const GRAIN = [one, two, three, four, five];
/** Kept, so that the browser does not let go of them: when a wait comes there may be no time to get them ready. */
let pictures: HTMLImageElement[] | null = null, here = false;
export function loadWaiting(): Promise<unknown> {
	pictures ??= [shadow, paper, solid, ...GRAIN].map(src => Object.assign(new Image(), { fetchPriority: 'low', src }));
	return Promise.all(pictures.map(p => p.decode())).then(() => { here = true; }, () => { pictures = null; });
}

/** `still`: what was being waited for has failed. */
function Owl({ still }: { still?: boolean }) {
	const [shown, setShown] = useState(here);
	useEffect(() => { let gone = false; if (!shown) void loadWaiting().then(() => { if (!gone) setShown(here); }); return () => { gone = true; }; }, [shown]);
	return (
		<span className="nu-wait-owl" data-still={still || undefined} aria-hidden="true">
			{shown && (
				<>
					<img className="nu-wait-shadow" src={shadow} alt="" draggable={false} />
					<span>
						<img className="nu-wait-paper" src={paper} alt="" draggable={false} />
						<img src={solid} alt="" draggable={false} />
						{GRAIN.map(src => <img key={src} className="nu-wait-grain" src={src} alt="" draggable={false} />)}
					</span>
				</>
			)}
		</span>
	);
}

type Props = { title: string; /** A second line, for a wait that is long. */ hint?: string | null; still?: boolean; children?: ReactNode };
export function Waiting({ title, hint, still, children }: Props) {
	return (
		<div className="nu-wait">
			<Owl still={still} />
			<div role="status" aria-live="polite"><p>{title}</p><small>{hint}</small></div>
			{children}
		</div>
	);
}
