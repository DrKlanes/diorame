// The little scene of each card: the gesture, and what it does. Three to six seconds each, in numbers of `t` (s), with nothing recorded:
// they are the interface's own pieces and one drawing (drawing.tsx), so they change with it, with the theme and with the language.
import { useEffect, useState } from 'react';
import { blob, brush, cut, eraser, options, split } from './demosArc';
import { BAR_DEMOS, exportTo, file, hide, modes, view } from './demosBars';
import { cameras, CINEMA_DEMOS, lens, look, take } from './demosCinema';
import { effects, EFFECT_DEMOS, riso } from './demosEffects';
import { finish, ink, INK_DEMOS } from './demosInk';
import { depth, LAYER_DEMOS, layers } from './demosLayers';
import { move, text, TOOL_DEMOS } from './demosTools';
import { Night } from './drawing';
import { H, W, type Demo, type Look } from './stage';
import type { InnerId, PlaceId } from './ids';

const inner = { ...BAR_DEMOS, ...TOOL_DEMOS, ...INK_DEMOS, ...LAYER_DEMOS, ...CINEMA_DEMOS, ...EFFECT_DEMOS, split, cut } as Record<InnerId, Demo>;
/** `options`: the second step of the round, that is told with all of them around the tool. */
export type SceneId = PlaceId | InnerId | 'options';
export const DEMOS: Record<SceneId, Demo> = { ...inner, options, file, modes, hide, export: exportTo, depth, layers, ink, finish, view, blob, brush, eraser, move, text, cameras, lens, effects, riso, look, take };

const calm = matchMedia('(prefers-reduced-motion: reduce)');
/** Runs one from its start, over and over, only while its card is open. */
export function Scene({ of, at, ...look }: { of: SceneId; /** Stopped at a moment (s). */ at?: number } & Omit<Look, 't'>) {
	const [t, setT] = useState(0), { still, show } = DEMOS[of], long = DEMOS[of].for, isStill = calm.matches || at !== undefined;
	useEffect(() => {
		if (isStill) return;
		let frame = 0, from = -1;
		const tick = (now: number) => { if (from < 0) from = now; setT((now - from) / 1000 % long); frame = requestAnimationFrame(tick); };
		frame = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(frame);
	}, [long, isStill]);
	return <svg className="nu-scene" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true"><Night.Provider value={look.dark}>{show({ ...look, t: at ?? (calm.matches ? still : t) })}</Night.Provider></svg>;
}
