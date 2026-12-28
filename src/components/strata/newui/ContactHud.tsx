import { useEffect, useState } from 'react';
import { onContact, type ContactReport } from './press';

/** ?perf=1 only: what the last touches of a finger on the new interface measured, to calibrate FINGER (press.ts) on the iPad. */
export function ContactHud() {
	const [last, setLast] = useState<ContactReport[]>([]);
	useEffect(() => { onContact(r => setLast(all => [r, ...all].slice(0, 4))); return () => onContact(null); }, []);
	if (!last.length) return null;
	return (
		<div className="nu-hud" aria-hidden="true">
			{last.map((r, i) => <div key={i}>{Math.round(r.size)} px · {Math.round(r.ms)} ms · {Math.round(r.slip)} px · {r.chosen ? '✓' : '×'}</div>)}
		</div>
	);
}
