// The options of the effect that was touched last, over its column: two or three round buttons. A tap goes to the next one, a drag goes through
// them all; what each one is, in options.ts. Never of two effects at once, and a press on the drawing puts them away.
import { useEffect, useLayoutEffect, useRef } from 'react';
import { useTranslation } from '../../../../i18n';
import { isInkStroke } from '../../canvas/livingInk';
import { useStrata } from '../../StrataContext';
import { dial, DIAL, dragOf } from '../gesture';
import { Glyph, Icon } from '../glyphs';
import { listen } from '../press';
import { clamp } from '../springs';
import { hideTip, nameOnHover, tipAbove } from '../tip';
import { openZone } from '../zones';
import type { makeRow } from './columns';
import type { Effect } from './effects';
import { Level, Steps } from './Level';
import { optionsOf, type Option } from './options';

interface EffectOptionsProps {
	effect: Effect; index: number; row: ReturnType<typeof makeRow>;
	/** Nothing has ever been dragged here: the ones that are dragged say so. */
	withArrows: boolean;
	print: { isOpen: boolean; toggle: () => void };
	onDragged: () => void;
	onClose: () => void;
}

export function EffectOptions({ effect, index, row, withArrows, print, onDragged, onClose }: EffectOptionsProps) {
	const { state, dispatch } = useStrata();
	const { t, language } = useTranslation();
	const root = useRef<HTMLDivElement>(null);
	const options = optionsOf(effect.key, state, dispatch, { t, language }, print);
	const isInkless = effect.key === 'livingInk' && !state.shapes.some(isInkStroke);

	const said = (o: Option) => `${o.name} ${o.said}`;
	const say = (at: number, text: string, ms: number) => {
		const box = root.current!.getBoundingClientRect(), key = root.current!.querySelectorAll('[data-opt]')[at].getBoundingClientRect();
		tipAbove({ left: key.left, right: key.right, top: box.top, bottom: box.top }, { text }, ms);
	};
	// What is said is read after the state that has just changed (`latest`).
	const tell = (at: number, ms: number) => requestAnimationFrame(() => { const { options, say } = latest.current; if (root.current && options[at]) say(at, said(options[at]), ms); });
	const pullOn = (at: number) => {
		const { steps, at: first, go } = options[at], px = Math.min(DIAL.range.option, (steps - 1) * DIAL.optionStep) / Math.max(1, steps - 1);
		let now = first;
		onDragged();
		return (d: number) => { const to = clamp(first + Math.round(d / px), 0, steps - 1); if (to !== now) { now = to; go(to); } };
	};
	const tap = (at: number) => { const o = options[at]; if (o.isOpen !== undefined) { hideTip(); o.go(0); return; } if (!o.isAmount && o.steps > 1) o.go((o.at + 1) % o.steps); tell(at, DIAL.sayMs); };
	const latest = useRef({ options, say, pullOn, tap, onClose });
	latest.current = { options, say, pullOn, tap, onClose };

	useLayoutEffect(() => { row.hold(root.current, index); return () => row.hold(null, index); }, [row, index]);
	useEffect(() => {
		const el = root.current!, indexOf = (target: Element) => [...el.querySelectorAll('[data-opt]')].indexOf(target.closest('[data-opt]')!);
		const focus = (e: FocusEvent) => { if ((e.target as Element).matches(':focus-visible')) openZone(row.zone); };
		const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); latest.current.onClose(); } };
		el.addEventListener('focusin', focus);
		el.addEventListener('keydown', key);
		// Opened with the keyboard, it goes on in them.
		if (document.activeElement?.matches('[data-more]:focus-visible')) el.querySelector('input')?.focus();
		const off = [
			listen(el, target => { const at = indexOf(target); return at < 0 ? null : latest.current.options[at].isOpen !== undefined ? { tap: () => latest.current.tap(at) } : dial(() => latest.current.tap(at), dragOf(() => latest.current.pullOn(at), () => tell(at, 0), () => tell(at, DIAL.sayMs))); }),
			nameOnHover(el, target => { const at = indexOf(target); if (at >= 0) latest.current.say(at, latest.current.options[at].name, 0); }),
		];
		return () => { el.removeEventListener('focusin', focus); el.removeEventListener('keydown', key); off.forEach(f => f()); };
	}, [row, effect]);

	return (
		<div ref={root} className="nu-fx-options" role="group" aria-label={t('fx.options', { name: t(effect.name) })}>
			{isInkless && <p role="status">{t('fx.livingInk.noInk')}</p>}
			{options.map(o => {
				const isArc = o.isAmount || o.steps > 5;
				if (o.isOpen !== undefined) return (
					<div key={o.id}>
						<button type="button" data-opt={o.id} data-option aria-label={o.name} aria-expanded={o.isOpen}><i /><Icon name={o.face!} /></button>
					</div>
				);
				return (
					<div key={o.id}>
						<input type="range" className="nu-keys" min={0} max={o.steps - 1} step={1} value={o.at} aria-label={o.name} aria-valuetext={o.said} onChange={e => o.go(Number(e.target.value))} />
						<span data-opt={o.id} data-option aria-hidden="true">
							<svg width={40} height={40} viewBox="-20 -20 40 40">
								{isArc ? <Level r={15.5} share={Math.max(0, o.at) / Math.max(1, o.steps - 1)} mark={2.4} arrows={withArrows && o.isAmount} /> : <Steps r={15.5} of={o.steps} on={o.at + 1} isOne />}
								{o.number ? <text y={isArc ? 4.4 : 6} textAnchor="middle" fontSize={o.number.length > 2 ? 11.5 : 13.5}>{o.number}</text> : <g className={isArc ? 'nu-small' : undefined} transform={isArc ? 'translate(-8 -8) scale(.667)' : 'translate(-10 -8.2) scale(.83)'}><Glyph name={o.face!} /></g>}
							</svg>
						</span>
					</div>
				);
			})}
		</div>
	);
}
