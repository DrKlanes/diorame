// The bar of a text being written: its letter, its side, what it says and, between a small A and a large one, its size. The rules,
// the actions and the names are those of text/TextSessionPanel.tsx. Nothing of it but the field takes the keyboard.
import { useEffect, useLayoutEffect, useRef } from 'react';
import { analytics } from '../../../../analytics/analytics';
import { useTranslation } from '../../../../i18n';
import type { TextSession } from '../../../../types/strataTypes';
import { TEXT_FONTS } from '../../../../utils/textLayout';
import { useStrata } from '../../StrataContext';
import { Icon } from '../glyphs';
import { listen, type Control } from '../press';
import { clamp } from '../springs';
import { hideTip, nameOnHover, tipAbove } from '../tip';
import { barTop, LARGEST, placeOf, sizeAt, SMALLEST, USUAL } from './size';
import { TextGhost } from './TextGhost';

const FONTS = [['noir', 'text.font.noir'], ['mansion', 'text.font.mansion'], ['pharma', 'text.font.pharma'], ['comic', 'text.font.comic'], ['dungeons', 'text.font.dungeon']] as const;
const SIDES = ['left', 'center', 'right'] as const;
const MOST = 140;
/** Px of the slider from end to end. */
const TRACK = 132;
const STEPS: Record<string, number> = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 5, PageDown: -5 };
/** The size of the last text: the next one is born with it. */
let last = USUAL;

export function TextBar() {
	const { state, dispatch, getState } = useStrata();
	const { t } = useTranslation();
	const barRef = useRef<HTMLDivElement>(null), fieldRef = useRef<HTMLTextAreaElement>(null), trackRef = useRef<HTMLDivElement>(null);
	const text = state.textSession, size = text.fontSize ?? last, place = placeOf(size);
	const update = (payload: Partial<TextSession>) => dispatch({ type: 'UPDATE_TEXT_SESSION', payload });

	// In the help it is only shown: no keyboard comes out.
	useEffect(() => { if (!document.documentElement.dataset.help) fieldRef.current?.focus(); }, [text.x, text.y]);
	useLayoutEffect(() => { if (text.fontSize === undefined) dispatch({ type: 'UPDATE_TEXT_SESSION', payload: { fontSize: last } }); }, [text.fontSize, dispatch]);

	useLayoutEffect(() => {
		const seen = window.visualViewport, bar = barRef.current!;
		const put = () => { bar.style.top = `${barTop(window.innerHeight, { top: seen?.offsetTop ?? 0, height: seen?.height ?? window.innerHeight }, bar.offsetHeight).toFixed(1)}px`; };
		put();
		window.addEventListener('resize', put);
		for (const type of ['resize', 'scroll']) seen?.addEventListener(type, put);
		return () => { window.removeEventListener('resize', put); for (const type of ['resize', 'scroll']) seen?.removeEventListener(type, put); };
	}, []);

	const resize = (to: number) => { last = sizeAt(to); if (last !== getState().textSession.fontSize) update({ fontSize: last }); };
	const cancel = () => dispatch({ type: 'CANCEL_TEXT_SESSION' });
	const done = () => {
		const counts = getState().textSession.content.trim() !== '';
		dispatch({ type: 'COMMIT_TEXT_SESSION' });
		if (counts) analytics.strokeEnded('text');
	};

	const find = (target: Element, x: number): Control | null => {
		const el = target.closest<HTMLElement>('button, .nu-size');
		if (!el) return null;
		if (el.matches('.nu-size')) {
			const track = trackRef.current!.getBoundingClientRect(), at = (x - track.left) / TRACK, held = Math.abs(at - place) * TRACK < 24;
			// Taken by the handle it goes with the hand; anywhere else, to where it was pressed.
			const from = held ? place : at;
			return { tap: () => resize(at), drag: { begin: () => resize(from), move: dx => resize(from + dx / TRACK), end: () => {} } };
		}
		const { font, side, act } = el.dataset;
		return { tap: font ? () => update({ font: font as TextSession['font'] }) : side ? () => update({ align: side as TextSession['align'] }) : act === 'done' ? done : cancel };
	};
	const latest = useRef(find);
	latest.current = find;
	useEffect(() => {
		// Each row, and not the bar: what is pressed in the field is the browser's.
		const rows = [...barRef.current!.querySelectorAll<HTMLElement>('.nu-row')];
		const off = rows.flatMap(row => [
			listen(row, (target, x) => latest.current(target, x)),
			nameOnHover(row, target => { const el = target.closest<HTMLElement>('[data-font], [data-side], .nu-size'); if (el) tipAbove(el.getBoundingClientRect(), { text: el.getAttribute('aria-label')! }, 0); }),
		]);
		return () => { off.forEach(stop => stop()); hideTip(); };
	}, []);

	return (
		<>
			<TextGhost />
			<div ref={barRef} className="nu-text" data-box>
				<div className="nu-row">
					{FONTS.map(([font, name]) => (
						<button key={font} type="button" className="nu-key" data-font={font} aria-label={t(name)} aria-pressed={text.font === font}><i /><span style={{ font: `${TEXT_FONTS[font].weight} 15px ${TEXT_FONTS[font].family}` }}>Aa</span></button>
					))}
					<u />
					{SIDES.map(side => <button key={side} type="button" className="nu-key" data-side={side} aria-label={t(`text.align.${side}`)} aria-pressed={text.align === side}><i /><Icon name={side} /></button>)}
				</div>
				<textarea ref={fieldRef} rows={2} value={text.content} placeholder={t('text.placeholder')} style={{ fontFamily: TEXT_FONTS[text.font].family }}
					onChange={e => { if (e.target.value.length <= MOST) update({ content: e.target.value }); }}
					onKeyDown={e => {
						if (e.key === 'Escape') { e.preventDefault(); cancel(); }
						if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { e.preventDefault(); done(); }
					}} />
				<div className="nu-row">
					<div className="nu-size" role="slider" tabIndex={0} aria-label={t('text.size')} aria-valuemin={SMALLEST} aria-valuemax={LARGEST} aria-valuenow={size}
						onKeyDown={e => { if (e.key in STEPS) { e.preventDefault(); e.stopPropagation(); resize(clamp(place + STEPS[e.key] / 30, 0, 1)); } }}>
						<span style={{ fontSize: 12 }}>A</span>
						<div ref={trackRef} style={{ width: TRACK }}><i style={{ left: place * TRACK }} /></div>
						<span style={{ fontSize: 24 }}>A</span>
					</div>
					<small data-near={text.content.length > MOST - 10 || undefined}>{text.content.length}/{MOST}</small>
					<button type="button" className="nu-word" data-act="cancel">{t('text.action.cancel')}</button>
					<button type="button" className="nu-word" data-act="done">{t('text.action.done')}</button>
				</div>
			</div>
		</>
	);
}
