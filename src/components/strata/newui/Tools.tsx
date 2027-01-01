// The five tools, coming out of the bottom edge, and the options of the chosen one around its head. React writes what they are;
// where they stand is written by hand: the tools with a CSS transition, the options with springs (ring.ts).
import { useEffect, useLayoutEffect, useRef, useState, type MutableRefObject, type RefObject } from 'react';
import toolsUrl from '../../../assets/new-tools.webp';
import type { ToolType } from '../../../types/strataTypes';
import { useTranslation } from '../../../i18n';
import { localizeShortcut } from '../../../utils/keyboardShortcuts';
import { useStrata } from '../StrataContext';
import { HEAD, makeHeads } from './heads';
import type { Ink } from './ink';
import { INK_SHAPE } from './inkShape';
import { listen, type Control } from './press';
import { makeRing } from './ring';
import { hideTip, nameOnHover, tipAbove } from './tip';
import { indexOf, middle, nearTools, outBy, STEP, TOOLS, toolX } from './toolbox';
import { ERASER_PLACES, useOptions, type Option } from './useOptions';
import { addZone, onAway, openZone, removeZone, steppedAside, type Zone } from './zones';


/** The drawings have to be here before the tools come out: otherwise there would be five holes in the edge. */
export async function loadTools(): Promise<void> {
	const image = new Image();
	image.src = toolsUrl;
	await image.decode();
}

/** What moves of the tools, outside React. */
function makeTools(root: () => HTMLElement | null, paletteZone: RefObject<Zone | null>) {
	const now = { chosen: 0, locked: false, pointed: -1, options: 0, first: 0 };
	const all = <T extends HTMLElement>(selector: string) => [...root()?.querySelectorAll<T>(selector) ?? []];
	const stand = () => {
		const pose = { open: zone.open, away: steppedAside(), locked: now.locked, pointed: now.pointed };
		all('.nu-tool').forEach((el, i) => {
			const chosen = i === now.chosen, out = outBy(i, chosen, pose);
			el.style.height = `${chosen ? out : 82}px`;
			(el.firstElementChild as HTMLElement).style.transform = `translateY(${(-out).toFixed(1)}px) scale(1.08)`;
		});
	};
	const ring = makeRing(() => {
		const outer = all('.nu-option[data-beside]')[0], arc = all('.nu-option:not([data-beside])');
		return { arc, outer: outer ? { el: outer, beside: arc.findIndex(el => el.dataset.option === outer.dataset.beside) } : null, mark: all('.nu-part')[0] ?? null };
	});
	const aim = () => ring.aim({ tool: now.chosen, count: now.options, first: now.first, open: zone.open, paletteOpen: !!paletteZone.current?.open, locked: now.locked });
	const refresh = () => {
		const el = root();
		if (el) el.style.left = `${middle()}px`;
		stand();
		aim();
	};
	/** At rest the options are only seen: what is pressed there is the drawing. */
	const show = (open: boolean) => { const el = root(); if (el) el.toggleAttribute('data-open', open); };
	const zone: Zone = addZone(
		'.nu-tools',
		(x, y, open) => nearTools(x - middle(), window.innerHeight - y, now.chosen, open),
		open => { if (!open) now.pointed = -1; show(open); stand(); aim(); },
		'tools',
	);
	/** The one under the pointer comes forward; the others do not move. */
	const point = (at: number) => { if (at !== now.pointed) { now.pointed = at; stand(); } };
	return { now, zone, refresh, aim, stand, point };
}

type Props = { ink: Ink; locked: boolean; paletteZone: RefObject<Zone | null>; refreshRef: MutableRefObject<() => void> };

export function Tools({ ink, locked, paletteZone, refreshRef }: Props) {
	const { state, dispatch } = useStrata();
	const { t } = useTranslation();
	const rootRef = useRef<HTMLDivElement>(null);
	const [tools] = useState(() => makeTools(() => rootRef.current, paletteZone));
	const [heads] = useState(() => makeHeads(() => rootRef.current)), wereShown = useRef(false);
	const options = useOptions();
	const { tool } = state;
	const inArc = options.filter(o => !o.beside).length, places = tool === 'eraser' ? ERASER_PLACES : inArc, first = options.filter(o => o.later && !o.beside).length, hasOuter = inArc < options.length, lit = options.filter(o => o.on).map(o => o.id).join();

	useLayoutEffect(() => {
		Object.assign(tools.now, { chosen: indexOf(tool), locked, options: places, first });
		tools.refresh();
	}, [tools, tool, locked, inArc, places, first, hasOuter, lit]);

	const { color, angle, intensity, finish, whole, radial, lightX, lightY } = ink;
	useLayoutEffect(() => { heads.show(ink, !wereShown.current); wereShown.current = true; }, [heads, color, angle, intensity, finish, whole, radial, lightX, lightY]); // eslint-disable-line react-hooks/exhaustive-deps
	useEffect(() => heads.watch(), [heads]);

	useEffect(() => {
		const { aim, refresh, stand, zone } = tools;
		refreshRef.current = aim;
		window.addEventListener('resize', refresh);
		const off = onAway(stand);
		return () => { window.removeEventListener('resize', refresh); off(); refreshRef.current = () => {}; removeZone(zone); };
	}, [tools, refreshRef]);

	const nameOf = (o: Option) => ({ text: o.tip ?? o.name, shortcut: o.shortcut && localizeShortcut(o.shortcut, t) });
	const optionOf = (el: Element) => options.find(o => o.id === el.getAttribute('data-option'));

	const find = (target: Element): Control | null => {
		const open = () => openZone(tools.zone);
		const el = target.closest<HTMLElement>('[data-tool]');
		if (el) return { open, tap: () => {
			if (el.dataset.tool === tool) return;
			// Its options come out with the same touch, and stay until something is drawn.
			tools.zone.stays = true;
			dispatch({ type: 'SET_TOOL', payload: el.dataset.tool as ToolType });
		} };
		const optionEl = target.closest<HTMLElement>('[data-option]'), option = optionEl && optionOf(optionEl);
		if (!option || option.off) return null;
		// Its name afterwards, once React has written the new one.
		const sayIt = (ms?: number) => requestAnimationFrame(() => { const now = latest.current.optionOf(optionEl); if (now && optionEl.isConnected) tipAbove(optionEl.getBoundingClientRect(), latest.current.nameOf(now), ms); });
		const drag = option.slider?.drag;
		return {
			open,
			tap: () => { option.act?.(); if (option.saysName) sayIt(); },
			drag: drag && { begin: drag.begin, move: (...at) => { drag.move(...at); sayIt(0); }, end: () => { drag.end(); requestAnimationFrame(hideTip); } },
		};
	};
	const say = (target: Element) => {
		const el = target.closest<HTMLElement>('[data-tool], [data-option]');
		if (!el) return;
		const def = TOOLS.find(d => d.tool === el.dataset.tool), option = optionOf(el);
		if (def) {
			// Above its head, wherever that is now.
			const top = window.innerHeight - outBy(indexOf(def.tool), def.tool === tool, { open: true, away: false, locked: false, pointed: indexOf(def.tool) });
			const { left, right, bottom } = el.getBoundingClientRect();
			// Over the one in hand are its options, and that is where the pointer goes next.
			const buttons = def.tool === tool ? [...rootRef.current!.querySelectorAll('.nu-option > .nu-body')].map(b => b.getBoundingClientRect()) : [];
			tipAbove({ left, right, top, bottom }, { text: t(def.nameKey), shortcut: def.shortcut }, 0, buttons);
		} else if (option) tipAbove(el.getBoundingClientRect(), nameOf(option), 0);
	};
	const latest = useRef({ find, say, nameOf, optionOf });
	latest.current = { find, say, nameOf, optionOf };

	useEffect(() => {
		const root = rootRef.current!, { point, zone } = tools;
		const hover = (e: PointerEvent) => {
			if (e.pointerType === 'touch' || e.buttons) return;
			const el = (e.target as Element).closest<HTMLElement>('[data-tool]');
			point(el ? indexOf(el.dataset.tool as ToolType) : -1);
		};
		const leave = () => point(-1), focus = (e: FocusEvent) => { if ((e.target as Element).matches(':focus-visible')) openZone(zone); };
		root.addEventListener('pointerover', hover);
		root.addEventListener('pointerleave', leave);
		root.addEventListener('focusin', focus);
		const off = [listen(root, target => latest.current.find(target)), nameOnHover(root, target => latest.current.say(target))];
		return () => {
			root.removeEventListener('pointerover', hover);
			root.removeEventListener('pointerleave', leave);
			root.removeEventListener('focusin', focus);
			off.forEach(stop => stop());
		};
	}, [tools]);

	return (
		<div ref={rootRef} className="nu-tools" data-locked={locked || undefined} data-lit={lit ? '' : undefined}>
			{TOOLS.map((def, i) => (
				<button key={def.tool} type="button" className="nu-tool" data-tool={def.tool} aria-label={t(def.nameKey)} aria-pressed={def.tool === tool} disabled={locked}
					style={{ left: toolX(i) - STEP / 2, width: STEP, zIndex: def.tool === tool ? 2 : 1 }}>
					<span className="nu-drawing">
						{INK_SHAPE[def.tool] && <canvas data-head={def.tool} width={HEAD.width * HEAD.sharp} height={HEAD.height * HEAD.sharp} style={{ width: HEAD.width, height: HEAD.height }} />}
						<span style={{ backgroundImage: `url(${toolsUrl})`, backgroundPositionX: i * -84 }} />
					</span>
				</button>
			))}
			<div className="nu-options">
				<i className="nu-part" aria-hidden="true" />
				{options.map(o => {
					const common = { className: 'nu-option', 'data-option': o.id, 'data-beside': o.beside, 'aria-label': o.name };
					if (!o.slider) return <button key={tool + o.id} type="button" {...common} aria-pressed={o.on} disabled={o.off || locked}><i className="nu-body" />{o.icon}</button>;
					const { min, max, now, text, nudge, settle } = o.slider;
					return (
						<div key={tool + o.id} {...common} role="slider" tabIndex={locked ? -1 : 0} aria-valuemin={min} aria-valuemax={max} aria-valuenow={now} aria-valuetext={text}
							onKeyDown={e => {
								const dir = e.key === 'ArrowUp' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowDown' || e.key === 'ArrowLeft' ? -1 : 0;
								if (!dir || locked) return;
								e.preventDefault();
								e.stopPropagation();
								nudge(dir);
							}}
							onKeyUp={e => { if (e.key.startsWith('Arrow')) settle(); }}>
							<i className="nu-body" />
							{o.icon}
						</div>
					);
				})}
			</div>
		</div>
	);
}
