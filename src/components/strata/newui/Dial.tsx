// The gradient, large: the paint as it stays in the drawing, the ball that places its light and, above, its two switches (over each
// shape or the whole layer; along a line or from a point). Beside the open palette while the layer has a gradient, to be touched
// itself; and it follows what is pulled from the loaded colour (GradientPull.tsx).
import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import { useTranslation } from '../../../i18n';
import { overBox, paintOf } from '../canvas/light';
import { useStrata } from '../StrataContext';
import { Icon, type GlyphName } from './glyphs';
import { aim } from './GradientPull';
import { at, centre, degOf, DIAL, dialBox, handAt, MARKS, restHand, RIM, ringOf, setBall } from './hand';
import type { Ink } from './ink';
import { FINGERTIP, listen, type Control } from './press';
import { nameOnHover, tipAbove } from './tip';

const { size: SIZE } = DIAL, C = SIZE / 2;
/** Px of the paint for each one of the dial. */
const SHARP = 2;

/** What a round shape of the size of the dial has, alone in its layer. What moves are elements of their own, with their own layer:
 *  moved inside the drawing, Safari left pieces of them on the colour. */
function paint(canvas: HTMLCanvasElement, ink: Ink) {
	const g = canvas.getContext('2d')!, { x, y } = at(ink.angle, RIM);
	g.setTransform(SHARP, 0, 0, SHARP, SHARP * RIM, SHARP * RIM);
	g.clearRect(-RIM, -RIM, 2 * RIM, 2 * RIM);
	g.fillStyle = paintOf(g, ink.whole && !ink.radial ? { ax: -x, ay: -y, bx: x, by: y } : overBox(-RIM, RIM, -RIM, RIM, ink, () => RIM), ink.color, ink);
	g.fillRect(-RIM, -RIM, 2 * RIM, 2 * RIM);
}

/** `open`: keeps the palette open, whose piece this is; it says so to `rootRef`, with data-open. */
export function Dial({ ink, locked, open, rootRef }: { ink: Ink; locked: boolean; open: () => void; rootRef: RefObject<HTMLDivElement> }) {
	const { dispatch } = useStrata();
	const { t } = useTranslation();
	const paintRef = useRef<HTMLCanvasElement>(null);
	const { color, angle, intensity, finish, whole, radial, lightX, lightY } = ink;
	useLayoutEffect(() => { if (finish !== 'flat') paint(paintRef.current!, ink); restHand(ink); }, [color, angle, intensity, finish, whole, radial, lightX, lightY]); // eslint-disable-line react-hooks/exhaustive-deps

	const switches: { id: string; name: string; icon: GlyphName; on: boolean; to: { whole: boolean } | { radial: boolean } }[][] = [[
		{ id: 'shape', name: t('palette.spread.shape'), icon: 'perShape', on: !whole, to: { whole: false } },
		{ id: 'layer', name: t('palette.spread.layer'), icon: 'wholeLayer', on: whole, to: { whole: true } },
	], [
		{ id: 'linear', name: t('palette.spread.linear'), icon: 'linear', on: !radial, to: { radial: false } },
		{ id: 'radial', name: t('palette.spread.radial'), icon: 'radial', on: radial, to: { radial: true } },
	]];
	const find = (target: Element, x: number, y: number): Control => {
		const id = target.closest('[data-spread]')?.getAttribute('data-spread');
		if (id) { const s = switches.flat().find(q => q.id === id)!; return { open, tap: () => { if (!s.on) dispatch({ type: 'SET_PALETTE_GRADIENT_SPREAD', payload: s.to }); } }; }
		// From a point, what is around the paint is the knob of the intensity. Whatever is taken is kept until it is let go.
		const isRim = radial && target !== paintRef.current, held = aim(ink, dispatch);
		const go = (px: number, py: number, isFirst = false) => { const c = centre(); if (isRim) held.turn(degOf({ x: px - c.x, y: py - c.y }), isFirst); else held.move(handAt(px, py)); };
		return {
			open,
			tap: () => { go(x, y, true); held.end(); },
			drag: { from: 2, widest: FINGERTIP, begin: () => go(x, y, true), move: (_dx, _dy, px, py) => go(px, py), end: held.end },
		};
	};
	const say = (target: Element) => {
		const key = target.closest('[data-spread]');
		if (key) tipAbove(key.getBoundingClientRect(), { text: key.getAttribute('aria-label')! }, 0);
		else tipAbove(dialBox(), { text: t(!radial ? 'palette.direction' : target === paintRef.current ? 'palette.light' : 'palette.intensity') }, 0);
	};
	const latest = useRef({ find, say });
	latest.current = { find, say };
	useEffect(() => {
		const off = [listen(rootRef.current!, (...args) => latest.current.find(...args)), nameOnHover(rootRef.current!, target => latest.current.say(target))];
		return () => off.forEach(stop => stop());
	}, [rootRef]);

	const mark = at(radial ? ringOf(intensity) : angle, MARKS);
	return (
		<div ref={rootRef} className="nu-dial" data-flat={finish === 'flat' || locked || undefined} data-radial={radial || undefined} style={{ width: SIZE, right: DIAL.right, bottom: DIAL.bottom }}>
			<div className="nu-dial-keys" style={{ height: DIAL.keys }}>
				{switches.map(two => (
					<div key={two[0].id}>
						{two.map(s => <button key={s.id} type="button" className="nu-key" data-spread={s.id} aria-label={s.name} aria-pressed={s.on}><i /><Icon name={s.icon} /></button>)}
					</div>
				))}
			</div>
			<div className="nu-dial-face" style={{ height: SIZE }} aria-hidden="true">
				<svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`}>
					<circle className="nu-dial-body" cx={C} cy={C} r={75} />
					<g className="nu-dial-marks">
						{Array.from({ length: 24 }, (_, i) => {
							// As a knob, from its first mark to its last: the ones it has gone past are lit.
							const { x, y } = at(i * 15, MARKS), step = (i + 16) % 24, axis = radial ? step % 5 === 0 : i % 6 === 0;
							if (radial && step > 20) return null;
							return <circle key={i} cx={(C + x).toFixed(2)} cy={(C + y).toFixed(2)} r={axis ? 1.6 : .9} opacity={radial ? (step <= intensity * 20 + .01 ? 1 : .4) : axis ? 1 : .6} />;
						})}
					</g>
					<circle cx={C} cy={C} r={RIM} fill="url(#nu-chequer)" />
				</svg>
				<canvas ref={paintRef} width={2 * RIM * SHARP} height={2 * RIM * SHARP} style={{ width: 2 * RIM, height: 2 * RIM, left: C - RIM, top: C - RIM }} />
				<i className="nu-dial-mark" style={{ transform: `translate(${mark.x.toFixed(2)}px,${mark.y.toFixed(2)}px)` }} />
				<i ref={setBall} className="nu-dial-ball" />
			</div>
		</div>
	);
}
