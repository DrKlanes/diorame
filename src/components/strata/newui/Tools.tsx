// The five tools, coming out of the bottom edge, and the options of the chosen one around its head. React writes what they are;
// where they stand is written by hand: the tools with a CSS transition, the options with springs (ring.ts).
import { useEffect, useLayoutEffect, useRef, useState, type MutableRefObject, type RefObject } from 'react';
import toolsUrl from '../../../assets/new-tools.webp';
import type { ToolType } from '../../../types/strataTypes';
import { useTranslation } from '../../../i18n';
import { localizeShortcut } from '../../../utils/keyboardShortcuts';
import { useStrata } from '../StrataContext';
import type { Ink } from './ink';
import { listen, type Control } from './press';
import { makeRing } from './ring';
import { hideTip, nameOnHover, tipAbove } from './tip';
import { indexOf, middle, nearTools, outBy, STEP, TOOLS, toolX } from './toolbox';
import { useOptions, type Option } from './useOptions';
import { addZone, onAway, openZone, removeZone, steppedAside, type Zone } from './zones';

/** Where the ink shows through the drawing of the blob and the brush: the outline of their heads, traced from the drawing. */
const INK_SHAPE: Partial<Record<ToolType, string>> = {
	blob: 'M42.6 0.2L46.6 0.8L51.2 2.2L54.9 4.2L58.1 6.8L61.5 10.2L64.6 14.8L67 19.8L68.6 26.2L68.9 32.2L68.4 35.2L67 39.2L65 42.8L61.6 46.2L58.1 48.8L53.5 50.8L50.2 51.8L34.5 52L30.5 51L25.6 49L22.1 46.5L19.6 44L17.2 40.5L15.9 37L15.1 33.5L14.9 28L15.4 24.5L16.2 21L17.6 17.5L20.1 13L22.4 10L26.4 6L29.9 3.5L32.8 2L38 0.5Z',
	brush: 'M42.1 1.4L42.6 4.9L43.8 9.4L45.8 14.9L51 26.9L52.9 31.9L54.1 35.9L54.6 38.9L55.4 41.4L55.6 47.9L55.1 49.9L53.5 52.9L51.5 54.9L49 56.4L35.2 56.4L32.1 54.4L30 51.9L28.6 48.4L28.6 43.4L30.1 36.4L31.2 32.9L36.9 19.9L40 11.9L41.6 5.4L42 1.4Z',
};

/** The drawings have to be here before the tools come out: otherwise there would be five holes in the edge. */
export async function loadTools(): Promise<void> {
	const image = new Image();
	image.src = toolsUrl;
	await image.decode();
}

/** What moves of the tools, outside React. */
function makeTools(root: () => HTMLElement | null, paletteZone: RefObject<Zone | null>) {
	const now = { chosen: 0, locked: false, pointed: -1, options: 0 };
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
		return { arc, outer: outer ? { el: outer, beside: arc.findIndex(el => el.dataset.option === outer.dataset.beside) } : null };
	});
	const aim = () => ring.aim({ tool: now.chosen, count: now.options, open: zone.open, paletteOpen: !!paletteZone.current?.open, locked: now.locked });
	const refresh = () => {
		const el = root();
		if (el) el.style.left = `${middle()}px`;
		stand();
		aim();
	};
	/** At rest the options are only seen: what is pressed there is the drawing. */
	const show = (open: boolean) => { const el = root(); if (el) el.toggleAttribute('data-open', open); };
	const zone: Zone = addZone(
		(x, y, open) => nearTools(x - middle(), window.innerHeight - y, now.chosen, open),
		open => { if (!open) now.pointed = -1; show(open); stand(); aim(); },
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
	const options = useOptions();
	const { tool } = state;
	const inArc = options.filter(o => !o.beside).length, hasOuter = inArc < options.length, lit = options.filter(o => o.on).map(o => o.id).join();

	useLayoutEffect(() => {
		Object.assign(tools.now, { chosen: indexOf(tool), locked, options: inArc });
		tools.refresh();
	}, [tools, tool, locked, inArc, hasOuter, lit]);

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
			tipAbove({ left, right, top, bottom }, { text: t(def.nameKey), shortcut: def.shortcut }, 0);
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
						{INK_SHAPE[def.tool] && (
							<svg width={84} height={57} aria-hidden="true">
								{ink.finish === 'fade' && <path d={INK_SHAPE[def.tool]} fill="url(#nu-chequer)" />}
								<path d={INK_SHAPE[def.tool]} fill={ink.finish === 'flat' ? ink.color : 'url(#nu-ink)'} />
							</svg>
						)}
						<span style={{ backgroundImage: `url(${toolsUrl})`, backgroundPositionX: i * -84 }} />
					</span>
				</button>
			))}
			<div className="nu-options">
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
