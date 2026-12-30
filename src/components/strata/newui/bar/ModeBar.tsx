// The top bar's middle: DRAW and CINEMA, written, with the ink that travels to the one that is on; the way out of the animation, while it is on;
// and hiding all of it.
// In the place of topbar/ModeSwitchPill.tsx, that TopBar.tsx keeps for today's interface.
import { useLayoutEffect, useRef } from 'react';
import { useTranslation } from '../../../../i18n';
import { useStrata } from '../../StrataContext';
import { Icon } from '../glyphs';
import { usePiece, type Key } from './usePiece';

export function ModeBar({ dark }: { dark: boolean }) {
	const { state, dispatch } = useStrata();
	const { t } = useTranslation();
	const root = useRef<HTMLDivElement>(null), inkRef = useRef<HTMLSpanElement>(null);
	const isLocked = state.isAnimationMode && state.isAnimationPlaying;
	const key = (text: string, act: () => void, isOff: boolean): Key => ({ tip: { text }, act: isOff ? undefined : act });
	const keys: Record<string, Key> = {
		drawing: key(t('topbar.mode.draw'), () => dispatch({ type: 'SET_MODE', payload: 'drawing' }), isLocked),
		cinematic: key(t('topbar.mode.view'), () => dispatch({ type: 'SET_MODE', payload: 'cinematic' }), isLocked),
		hide: key(t('topbar.mode.hideUi'), () => dispatch({ type: 'TOGGLE_UI' }), isLocked),
	};
	if (state.isAnimationMode) keys.animation = key(t('topbar.anim.toggle'), () => dispatch({ type: 'TOGGLE_ANIMATION_MODE' }), false);
	usePiece(root, 'below', keys);

	useLayoutEffect(() => {
		const bar = root.current!, ink = inkRef.current!;
		const put = () => {
			const on = bar.querySelector<HTMLElement>('.nu-choice[aria-pressed=true]')!, isPlaced = ink.style.width !== '';
			ink.style.width = `${on.offsetWidth}px`;
			ink.style.transform = `translateX(${on.offsetLeft}px)`;
			// Where it is first is not a trip.
			if (!isPlaced) { void ink.offsetWidth; ink.dataset.placed = ''; }
		};
		put();
		const watch = new ResizeObserver(put);
		watch.observe(bar);
		return () => watch.disconnect();
	});

	const word = (id: string, isOn?: boolean) => <button type="button" className="nu-item nu-choice" data-key={id} aria-pressed={isOn} disabled={!keys[id].act}>{keys[id].tip.text}</button>;
	return (
		<div className="nu" data-dark={dark || undefined}>
			<div ref={root} className="nu-piece nu-modes">
				<div className="nu-plate" />
				<div className="nu-keys-row" data-part>
					<span ref={inkRef} aria-hidden="true" />
					{word('drawing', state.mode === 'drawing')}
					{word('cinematic', state.mode === 'cinematic')}
					{keys.animation && <button type="button" className="nu-key" data-key="animation" aria-label={keys.animation.tip.text} aria-pressed="true"><i /><Icon name="film" /></button>}
					<button type="button" className="nu-key" data-key="hide" aria-label={keys.hide.tip.text} disabled={isLocked}><Icon name="eyeOff" /></button>
				</div>
			</div>
		</div>
	);
}
