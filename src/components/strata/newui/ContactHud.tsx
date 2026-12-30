import { useEffect, useState } from 'react';
import { watchArrivals, type Arrival } from './arrivals';
import { onContact, pressedNow, type ContactReport, type Pressed } from './press';

const ENDS: Record<Arrival['end'], string> = {
	drawn: 'llegó ✓', cut: 'cortado por el navegador ×', ignored: 'llegó y no empezó ×', late: 'llegó sin su principio ×', button: 'cayó en un botón ×',
};

const BY: Record<string, string> = { pen: 'lápiz', touch: 'dedo', mouse: 'ratón' };
const said = ({ button, by, ms, pen, fingers, let: gone }: Pressed) =>
	`pulsado: ${button ? `${button}, ${BY[by]}, ${Math.round(ms / 1000)} s` : 'nada'}${pen ? ' · lápiz apoyado' : ''}${fingers ? ` · dedos ${fingers}` : ''}${gone && ` · soltado: ${gone}`}`;

/** ?perf=1 only. First, what is taken to be pressed, by whom and for how long, and what was last let go because its end never came
 *  (press.ts). Then, whether the last stroke reached the canvas and how long after the last button (arrivals.ts). Under it, what the last
 *  touches of a finger on the new interface measured, to calibrate FINGER (press.ts) on the iPad. */
export function ContactHud() {
	const [last, setLast] = useState<ContactReport[]>([]);
	const [stroke, setStroke] = useState<Arrival | null>(null);
	useEffect(() => { onContact(r => setLast(all => [r, ...all].slice(0, 4))); return () => onContact(null); }, []);
	const [pressed, setPressed] = useState('');
	useEffect(() => watchArrivals(setStroke), []);
	useEffect(() => { const look = window.setInterval(() => setPressed(said(pressedNow())), 250); return () => clearInterval(look); }, []);
	return (
		<div className="nu-hud" aria-hidden="true">
			<div data-pressed>{pressed}</div>
			<div data-arrival={stroke?.end}>
				{stroke
					? `trazo ${stroke.n} · ${ENDS[stroke.end]}${stroke.button && ` · ${stroke.since === null ? '' : `${Math.round(stroke.since)} ms tras `}${stroke.button}`} · retenido ${Math.round(stroke.held)} ms`
					: 'trazo: ninguno todavía'}
			</div>
			{last.map((r, i) => <div key={i}>{Math.round(r.size)} px · {Math.round(r.ms)} ms · {Math.round(r.slip)} px · {r.chosen ? '✓' : '×'}</div>)}
		</div>
	);
}
