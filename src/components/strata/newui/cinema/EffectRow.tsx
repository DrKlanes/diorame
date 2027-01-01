// The row of the effects, at the bottom: a tap turns one on or off, a drag is its strength, that is the height of its column. The gesture
// is the viewfinder's (gesture.ts); where everything is, in columns.ts; what each one is, in effects.ts. Some have options as well
// (EffectOptions.tsx): they come with the tap that turns the effect on, and from then on with the three dots over its column.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useFxToggle } from '../../../../hooks/useFxToggle';
import { useTranslation } from '../../../../i18n';
import { useStrata } from '../../StrataContext';
import { dial, DIAL, dragOf, useDragged } from '../gesture';
import { Icon } from '../glyphs';
import { listen, type Control } from '../press';
import { nameOnHover, tipAbove } from '../tip';
import { openZone, removeZone } from '../zones';
import { PILING, RISING, WIDE } from './columnGrain';
import { makeRow } from './columns';
import { EffectOptions } from './EffectOptions';
import { dragFrom, EFFECTS, setStrength, shareOf, strengthOf, valueAt, type Effect } from './effects';
import { isChosen, techniqueOf } from './print';

/** `print`: whether the settings of the print (PrintSettings.tsx) are open, that are opened from the options of Super Riso. */
export function EffectRow({ print }: { print: { isOpen: boolean; toggle: () => void } }) {
	const { state, dispatch } = useStrata();
	const { t, language } = useTranslation();
	const root = useRef<HTMLDivElement>(null), held = useRef(-1);
	const [opened, setOpened] = useState<Effect['key'] | null>(null);
	const [row] = useState(() => makeRow(() => root.current, EFFECTS.length, () => setOpened(null)));
	const [at, setAt] = useState(row.resize);
	const [isDragged, markDragged] = useDragged('diorame-fx-strength-used');
	const [last, setLast] = useState<Effect['key'] | null>(null);
	// Turned off all at once, the ones that were on wait: touching any effect brings them back, as in today's pill.
	const { postProcessing: values, postProcessingSnapshot: waiting } = state, { on, toggle } = useFxToggle();
	const valueOf = (e: Effect) => strengthOf(e, values);
	const shown = opened && on[opened] ? EFFECTS.findIndex(e => e.key === opened) : -1;
	const withArrows = isDragged ? undefined : EFFECTS.find(e => e.key === last && on[e.key]) ?? EFFECTS.filter(e => on[e.key]).pop();

	const amount = (e: Effect) => {
		const v = valueOf(e);
		if (e.stops) return t(e.stops[Math.round(shareOf(e, v) * e.stops.length) - 1]);
		if (e.write === 'px') return `${v}px`;
		if (e.write) return v.toLocaleString(language, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
		if (!e.middle) return String(Math.round(v * 100));
		return `${v >= .005 ? '+' : ''}${(Math.abs(v) < .005 ? 0 : v).toLocaleString(language, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
	};
	/** Of Super Riso, what its column is in the technique that is on. */
	const strengthName = (e: Effect) => t(e.key === 'superRiso' ? techniqueOf(values.superRiso).strength : e.name);
	const said = (e: Effect) => on[e.key] ? `${strengthName(e)} ${amount(e)}` : t(e.name);
	const say = (i: number, text: string, ms: number) => tipAbove(row.boxOf(i), { text }, ms);
	// What is said is read after the state that has just changed (`latest`).
	const tell = (i: number, ms: number) => requestAnimationFrame(() => latest.current.say(i, latest.current.said(EFFECTS[i]), ms));

	const tap = (i: number) => {
		const e = EFFECTS[i];
		if (waiting) dispatch({ type: 'TOGGLE_FX_MASTER' }); else if (!toggle(e.key)) return;
		setLast(e.key);
		setOpened(e.hasOptions && !waiting && !on[e.key] ? e.key : null);
		tell(i, DIAL.sayMs);
	};
	const pullOn = (i: number) => {
		const e = EFFECTS[i], first = valueOf(e), wasOn = !!(waiting ?? on)[e.key], from = dragFrom(e, wasOn ? first : null);
		let isOn = wasOn, now = first, isCounted = wasOn, isRefused = false;
		held.current = i;
		markDragged();
		setLast(e.key);
		setOpened(is => e.hasOptions && (!wasOn || is === e.key) ? e.key : null);
		if (waiting) dispatch({ type: 'TOGGLE_FX_MASTER' });
		return (d: number) => {
			if (isRefused) return;
			const to = from + d / DIAL.range.effect, next = e.stays && !isOn && to <= 0 ? null : valueAt(e, to);
			if (isOn !== (next !== null)) {
				if (!toggle(e.key, !isOn && !isCounted)) { isRefused = true; setOpened(null); return; }
				isOn = !isOn;
				isCounted ||= isOn;
			}
			// Pulled all the way down it is off, and keeps the strength it had for the next time.
			const v = next ?? first;
			if (v !== now) { now = v; dispatch(setStrength(e, values, v)); }
		};
	};

	const indexOf = (target: Element, x: number) => { const key = target.closest<HTMLElement>('[data-fx]')?.dataset.fx; return key ? EFFECTS.findIndex(e => e.key === key) : row.indexAt(x); };
	const find = (target: Element, x: number, y: number): Control => {
		const i = indexOf(target, x), open = () => openZone(row.zone, x || undefined, y || undefined);
		const more = target.closest<HTMLElement>('[data-more]')?.dataset.more as Effect['key'] | undefined;
		if (more) return { open, tap: () => setOpened(is => is === more ? null : more) };
		return { open, ...dial(() => latest.current.tap(i), dragOf(() => latest.current.pullOn(i), () => tell(i, 0), () => { held.current = -1; tell(i, DIAL.sayMs); })) };
	};
	const latest = useRef({ say, said, tap, pullOn, find }), printed = useRef(values.superRiso);
	latest.current = { say, said, tap, pullOn, find };

	useLayoutEffect(() => {
		EFFECTS.forEach((e, i) => row.set(i, !!on[e.key], shareOf(e, strengthOf(e, values)), held.current === i, { arrows: e === withArrows, middle: e.middle && .5, more: e.hasOptions }));
		row.settle(isChosen(printed.current, values.superRiso));
		printed.current = values.superRiso;
	}, [row, values, on, withArrows, shown, at]);
	// While they are there, leaving the row does not put them away.
	useEffect(() => { row.zone.stays = shown >= 0; }, [row, shown]);
	useEffect(() => {
		const el = root.current!, resize = () => setAt(row.resize());
		const focus = (e: FocusEvent) => { if ((e.target as Element).matches(':focus-visible')) openZone(row.zone); };
		el.addEventListener('focusin', focus);
		window.addEventListener('resize', resize);
		const off = [listen(el, (...args) => latest.current.find(...args)), nameOnHover(el, target => {
			const more = target.closest<HTMLElement>('[data-more]'), key = more?.dataset.more ?? target.closest<HTMLElement>('[data-fx]')?.dataset.fx, i = EFFECTS.findIndex(e => e.key === key);
			if (i >= 0 && more?.ariaExpanded !== 'true') latest.current.say(i, more?.ariaLabel ?? t(EFFECTS[i].name), 0);
		})];
		return () => { el.removeEventListener('focusin', focus); window.removeEventListener('resize', resize); off.forEach(f => f()); removeZone(row.zone); };
	}, [row, t]);

	return (
		<>
			<div ref={root} className="nu-effects" style={{ left: at.left, width: at.wide }}>
				<svg width={1} height={1}><path className="nu-base" /></svg>
				<div className="nu-effects-cells">
					{EFFECTS.map(e => (
						<div key={e.key} style={{ width: at.pitch }}>
							<div role="button" tabIndex={0} data-fx={e.key} data-option aria-label={e.key === 'superRiso' && on.superRiso ? `${t(e.name)}, ${said(e)}` : said(e)} aria-pressed={!!on[e.key]} data-waiting={waiting?.[e.key] || undefined}>
								<i>{Array.from({ length: e.middle ? RISING + PILING : RISING }, (_, k) => <em key={k} style={{ backgroundPositionX: -k * WIDE }} />)}</i>
								<b><svg width={18} height={20} viewBox="-9 -10 18 20"><path d={e === withArrows ? 'M-5.5 0H5.5M-4 -4.5L0 -8.5L4 -4.5M-4 4.5L0 8.5L4 4.5' : 'M-5.5 0H5.5'} /></svg></b>
								<span><Icon name={e.key} /></span>
								{e.middle && <u />}
							</div>
							{e.hasOptions && <button type="button" data-more={e.key} data-option disabled={!on[e.key]} aria-label={t('fx.options', { name: t(e.name) })} aria-expanded={opened === e.key}><svg width={20} height={6} viewBox="-10 -3 20 6" aria-hidden="true"><circle cx={-6} r={1.7} /><circle r={1.7} /><circle cx={6} r={1.7} /></svg></button>}
							{on[e.key] && <input type="range" className="nu-keys" min={e.min} max={e.max} step={e.step} value={valueOf(e)} aria-label={strengthName(e)} aria-valuetext={amount(e)}
								onChange={ev => dispatch(setStrength(e, values, Number(ev.target.value)))} />}
						</div>
					))}
				</div>
			</div>
			{shown >= 0 && <EffectOptions key={opened} effect={EFFECTS[shown]} index={shown} row={row} withArrows={!isDragged} print={print} onDragged={markDragged} onClose={() => { setOpened(null); root.current?.querySelector<HTMLElement>(`[data-more=${opened}]`)?.focus(); }} />}
		</>
	);
}
