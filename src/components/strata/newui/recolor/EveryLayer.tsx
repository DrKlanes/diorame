// The button that stays for a moment beside a colour just dropped, when that ink is in other layers too: it changes it there as well,
// in the same undo step. Not a mode: a stroke, another press, a change of anything or a few seconds, and it is gone.
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from '../../../../i18n';
import type { AppState } from '../../../../types/strataTypes';
import { useStrataLive } from '../../StrataContext';
import { Icon } from '../glyphs';
import { listen } from '../press';
import { hideTip, nameOnHover, tipAbove } from '../tip';
import { makeInkMap } from './inkMap';
import { besidePoint, layersWith, type Offer } from './offer';

const STAYS_MS = 5000;
/** While all of this is as it was when the colour fell, the offer still means the same. */
const SAME: (keyof AppState)[] = ['history', 'shapes', 'currentLayerIndex', 'hiddenLayers', 'isLayerSolo', 'drawingZoom', 'drawingPan', 'mode', 'isAnimationMode', 'isDrawing'];

export function EveryLayer({ offer, onEnd }: { offer: Offer; onEnd: () => void }) {
	const { state, dispatch } = useStrataLive();
	const { t } = useTranslation();
	const [first] = useState(state), isSame = SAME.every(k => state[k] === first[k]);
	const root = useRef<HTMLDivElement>(null), light = useRef<HTMLCanvasElement>(null);

	useEffect(() => { if (!isSame) onEnd(); }, [isSame, onEnd]);
	useEffect(() => {
		const el = root.current!;
		let timer = window.setTimeout(onEnd, STAYS_MS), isPainted = false;
		/** All that would change, painted once and only if somebody comes near: with the finger, touching it is enough. */
		const show = () => {
			clearTimeout(timer);
			const canvas = light.current, paper = document.querySelector('[data-drawing-canvas]')?.getBoundingClientRect();
			if (!canvas || !paper) return;
			if (!isPainted) {
				isPainted = true;
				const one = document.createElement('canvas');
				layersWith(first, offer.from).forEach((layer, i) => {
					const map = makeInkMap(first, paper, layer);
					map.paintChange(one, offer.from, offer.to);
					map.release();
					if (!i) { canvas.width = one.width; canvas.height = one.height; canvas.style.cssText = one.style.cssText; }
					canvas.getContext('2d')!.drawImage(one, 0, 0);
				});
				one.width = one.height = 0;
			}
			canvas.classList.add('nu-lit');
		};
		const leave = () => { clearTimeout(timer); timer = window.setTimeout(onEnd, STAYS_MS); light.current?.classList.remove('nu-lit'); };
		const near = (e: PointerEvent) => { if (e.pointerType !== 'touch' && !e.buttons) show(); };
		const away = (e: PointerEvent) => { if (e.pointerType !== 'touch') leave(); };
		// It only hears: a stroke that starts here is not made to wait (layers/useLayerTab.ts).
		const press = (e: PointerEvent) => { if (!el.contains(e.target as Node)) window.setTimeout(onEnd, 0); };
		const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onEnd(); };
		const change = () => { dispatch({ type: 'CHANGE_INK', payload: { from: offer.from, to: offer.to, everywhere: true } }); onEnd(); };
		const off = [listen(el, () => ({ tap: change })), nameOnHover(el, () => tipAbove(el.getBoundingClientRect(), { text: t('palette.inkEveryLayer') }, 0))];
		el.addEventListener('pointerenter', near);
		el.addEventListener('pointerleave', away);
		el.addEventListener('focusin', show);
		el.addEventListener('focusout', leave);
		window.addEventListener('pointerdown', press, { capture: true, passive: true });
		window.addEventListener('keydown', key);
		const canvas = light.current;
		return () => {
			clearTimeout(timer);
			off.forEach(stop => stop());
			hideTip();
			window.removeEventListener('pointerdown', press, { capture: true });
			window.removeEventListener('keydown', key);
			if (canvas) canvas.width = canvas.height = 0;
		};
	}, [offer, onEnd, first, dispatch, t]);

	const { x, y } = besidePoint(offer.x, offer.y, window.innerWidth);
	return (
		<>
			<canvas ref={light} className="nu-every-light" width={0} height={0} aria-hidden="true" />
			<div ref={root} className="nu-piece nu-every" style={{ left: x, top: y }}>
				<button type="button" className="nu-key" aria-label={t('palette.inkEveryLayer')}><Icon name="inkAllLayers" /></button>
			</div>
		</>
	);
}
