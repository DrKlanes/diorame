// The row of the effects, at the bottom: a tap turns one on or off, a drag is its strength, that is the height of its column. The gesture
// is the viewfinder's (gesture.ts); where everything is, in columns.ts; what each one is, in effects.ts.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { analytics } from '../../../../analytics/analytics';
import { useTranslation } from '../../../../i18n';
import { useStrata } from '../../StrataContext';
import { dial, DIAL, dragOf, useDragged } from '../gesture';
import { Drawing } from '../glyphs';
import { listen, type Control } from '../press';
import { nameOnHover, tipAbove } from '../tip';
import { openZone, removeZone } from '../zones';
import { makeRow } from './columns';
import { dragFrom, EFFECTS, shareOf, valueAt, type Effect } from './effects';

export function EffectRow() {
	const { state, dispatch } = useStrata();
	const { t, language } = useTranslation();
	const root = useRef<HTMLDivElement>(null), held = useRef(-1);
	const [row] = useState(() => makeRow(() => root.current, EFFECTS.length));
	const [at, setAt] = useState(row.resize);
	const [isDragged, markDragged] = useDragged('diorame-fx-strength-used');
	const [last, setLast] = useState<Effect['key'] | null>(null);
	// Turned off all at once, the ones that were on wait: touching any effect brings them back, as in today's pill.
	const { postProcessing: values, postProcessingEnabled: on, postProcessingSnapshot: waiting } = state;
	const valueOf = (e: Effect) => values[e.value] as number;
	const withArrows = isDragged ? undefined : EFFECTS.find(e => e.key === last && on[e.key]) ?? EFFECTS.filter(e => on[e.key]).pop();

	const amount = (e: Effect) => {
		const v = valueOf(e);
		if (e.stops) return t(e.stops[Math.round(shareOf(e, v) * e.stops.length) - 1]);
		if (!e.middle) return String(Math.round(v * 100));
		return `${v >= .005 ? '+' : ''}${(Math.abs(v) < .005 ? 0 : v).toLocaleString(language, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
	};
	const said = (e: Effect) => on[e.key] ? `${t(e.name)} ${amount(e)}` : t(e.name);
	const say = (i: number, text: string, ms: number) => tipAbove(row.boxOf(i), { text }, ms);
	// What is said is read after the state that has just changed (`latest`).
	const tell = (i: number, ms: number) => requestAnimationFrame(() => latest.current.say(i, latest.current.said(EFFECTS[i]), ms));

	const toggle = (e: Effect, count: boolean) => { dispatch({ type: 'TOGGLE_FX', payload: e.key }); if (count) analytics.filterApplied(e.key); };
	const tap = (i: number) => {
		const e = EFFECTS[i];
		setLast(e.key);
		if (waiting) dispatch({ type: 'TOGGLE_FX_MASTER' }); else toggle(e, !on[e.key]);
		tell(i, DIAL.sayMs);
	};
	const pullOn = (i: number) => {
		const e = EFFECTS[i], first = valueOf(e), wasOn = !!(waiting ?? on)[e.key], from = dragFrom(e, wasOn ? first : null);
		let isOn = wasOn, now = first, isCounted = wasOn;
		held.current = i;
		markDragged();
		setLast(e.key);
		if (waiting) dispatch({ type: 'TOGGLE_FX_MASTER' });
		return (d: number) => {
			const next = valueAt(e, from + d / DIAL.range.effect);
			if (isOn !== (next !== null)) { isOn = !isOn; toggle(e, isOn && !isCounted); isCounted ||= isOn; }
			// Pulled all the way down it is off, and keeps the strength it had for the next time.
			const v = next ?? first;
			if (v !== now) { now = v; dispatch({ type: 'SET_FX_INTENSITY', payload: { fx: e.value, value: v } }); }
		};
	};

	const indexOf = (target: Element, x: number) => { const key = target.closest<HTMLElement>('[data-fx]')?.dataset.fx; return key ? EFFECTS.findIndex(e => e.key === key) : row.indexAt(x); };
	const find = (target: Element, x: number, y: number): Control => {
		const i = indexOf(target, x);
		return { open: () => openZone(row.zone, x || undefined, y || undefined), ...dial(() => latest.current.tap(i), dragOf(() => latest.current.pullOn(i), () => tell(i, 0), () => { held.current = -1; tell(i, DIAL.sayMs); })) };
	};
	const latest = useRef({ say, said, tap, pullOn, find });
	latest.current = { say, said, tap, pullOn, find };

	useLayoutEffect(() => {
		EFFECTS.forEach((e, i) => row.set(i, !!on[e.key], shareOf(e, values[e.value] as number), held.current === i, e === withArrows, e.middle && .5));
	}, [row, values, on, withArrows]);
	useEffect(() => {
		const el = root.current!, resize = () => setAt(row.resize());
		const focus = (e: FocusEvent) => { if ((e.target as Element).matches(':focus-visible')) openZone(row.zone); };
		el.addEventListener('focusin', focus);
		window.addEventListener('resize', resize);
		const off = [listen(el, (...args) => latest.current.find(...args)), nameOnHover(el, target => { const cell = target.closest<HTMLElement>('[data-fx]'); if (cell) { const i = indexOf(cell, 0); latest.current.say(i, t(EFFECTS[i].name), 0); } })];
		return () => { el.removeEventListener('focusin', focus); window.removeEventListener('resize', resize); off.forEach(f => f()); removeZone(row.zone); };
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [row, t]);

	return (
		<div ref={root} className="nu-effects" style={{ left: at.left, width: at.wide }}>
			<svg width={1} height={1}><path className="nu-base" /></svg>
			<div className="nu-effects-cells">
				{EFFECTS.map(e => (
					<div key={e.key} style={{ width: at.pitch }}>
						<div role="button" tabIndex={0} data-fx={e.key} data-option aria-label={said(e)} aria-pressed={!!on[e.key]} data-waiting={waiting?.[e.key] || undefined}>
							<i />
							<b><svg width={18} height={20} viewBox="-9 -10 18 20"><path d={e === withArrows ? 'M-5.5 0H5.5M-4 -4.5L0 -8.5L4 -4.5M-4 4.5L0 8.5L4 4.5' : 'M-5.5 0H5.5'} /></svg></b>
							<span><svg className="nu-icon" width={20} height={20} viewBox="0 0 24 24" aria-hidden="true"><Drawing of={e.line} /></svg></span>
							{e.middle && <u />}
						</div>
						{on[e.key] && <input type="range" className="nu-keys" min={e.min} max={e.max} step={e.step} value={valueOf(e)} aria-label={t(e.name)} aria-valuetext={amount(e)}
							onChange={ev => dispatch({ type: 'SET_FX_INTENSITY', payload: { fx: e.value, value: Number(ev.target.value) } })} />}
					</div>
				))}
			</div>
		</div>
	);
}
