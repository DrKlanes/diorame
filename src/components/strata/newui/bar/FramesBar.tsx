// The row of the animation, under the two modes: going from one frame to another and playing them, making one, how fast they go, and
// how they are seen. In the place of topbar/AnimationPlayerUI.tsx, that TopBar.tsx keeps for today's interface. Turning the animation
// on is in the sheet of the file (FileBar.tsx) and turning it off, there and beside the modes (ModeBar.tsx).
// None of what is pressed again and again moves by itself (docs/teclas-fijas.md): what changes with each press has a width of its own.
import { useRef } from 'react';
import { MAX_LAYERS } from '../../../../constants/layers';
import { useTranslation } from '../../../../i18n';
import { getAnimationFrames } from '../../../../utils/animationFrames';
import { isFlatView } from '../../../../utils/flatView';
import { useStrata } from '../../StrataContext';
import { DIAL } from '../gesture';
import { Icon, type GlyphName } from '../glyphs';
import { tipBeside } from '../tip';
import { usePiece, type Key } from './usePiece';

const SPEEDS = [4, 6, 8, 12];
type FrameKey = Key & { icon: GlyphName; on?: boolean; /** Off, but it says why. */ isFaint?: boolean };

export function FramesBar({ dark }: { dark: boolean }) {
	const { state, dispatch } = useStrata();
	const { t } = useTranslation();
	const root = useRef<HTMLDivElement>(null);
	const { isAnimationPlaying: isPlaying, currentLayerIndex: at } = state;
	const inCinema = state.mode === 'cinematic', isFlat = isFlatView(state), isPingpong = state.animationPlaybackMode === 'pingpong';
	const frames = getAnimationFrames(state), here = frames.indexOf(at);
	const canAdd = state.totalLayers < MAX_LAYERS && !isPlaying;

	const why = () => tipBeside('below', root.current!.querySelector('[data-key=flat]')!.getBoundingClientRect(), { text: t('topbar.anim.flatView') }, DIAL.noticeMs);
	const keys: Record<string, FrameKey> = {
		back: { icon: 'frameBack', tip: { text: t('topbar.anim.frameBack'), shortcut: ',' }, act: isPlaying ? undefined : () => dispatch({ type: 'STEP_ANIMATION_FRAME', payload: -1 }) },
		play: { icon: isPlaying ? 'pause' : 'play', tip: { text: t(isPlaying ? 'topbar.anim.pause' : 'topbar.anim.play'), shortcut: 'P' }, act: frames.length < 2 ? undefined : () => dispatch({ type: 'SET_ANIMATION_PLAYING', payload: !isPlaying }) },
		next: { icon: 'frameNext', tip: { text: t('topbar.anim.frameForward'), shortcut: '.' }, act: isPlaying ? undefined : () => dispatch({ type: 'STEP_ANIMATION_FRAME', payload: 1 }) },
		blank: { icon: 'newFrame', tip: { text: t('topbar.anim.blankFrame'), shortcut: 'N' }, act: canAdd ? () => dispatch({ type: 'ADD_LAYER' }) : undefined },
		copy: { icon: 'duplicate', tip: { text: t('topbar.anim.newFrame'), shortcut: 'Shift+N' }, act: canAdd && here !== -1 ? () => dispatch({ type: 'DUPLICATE_LAYER', payload: at }) : undefined },
		order: { icon: isPingpong ? 'pingpong' : 'loop', tip: { text: t(isPingpong ? 'topbar.anim.playbackPingpong' : 'topbar.anim.playbackLoop') }, act: () => dispatch({ type: 'TOGGLE_ANIMATION_PLAYBACK_MODE' }) },
		onion: { icon: 'onion', on: state.isOnionSkinEnabled, tip: { text: t('topbar.anim.onionSkin'), shortcut: 'O' }, act: () => dispatch({ type: 'TOGGLE_ONION_SKIN' }) },
		// The flat view is always flat: there is nothing to switch there.
		flat: { icon: 'flatFrames', on: state.isAnimationFlatZ, isFaint: isFlat, tip: { text: t('topbar.anim.flat') }, act: isFlat ? why : () => dispatch({ type: 'TOGGLE_ANIMATION_FLAT_Z' }) },
	};
	const speeds = Object.fromEntries(SPEEDS.map(fps => [`fps-${fps}`, { tip: { text: String(fps) }, act: () => dispatch({ type: 'SET_ANIMATION_FRAMERATE', payload: fps }) }]));
	usePiece(root, 'below', { ...keys, ...speeds });

	const key = (id: string) => {
		const { icon, on, act, isFaint, tip } = keys[id];
		return <button type="button" className="nu-key" data-key={id} aria-label={tip.text} aria-pressed={on} aria-disabled={isFaint} disabled={!act}><i /><Icon name={icon} /></button>;
	};
	return (
		<div className="nu" data-dark={dark || undefined}>
			<div ref={root} className="nu-piece nu-frames">
				<div className="nu-plate" />
				<div className="nu-keys-row" data-part>
					{key('back')}{key('play')}{key('next')}
					<span className="nu-count" title={frames.length < 2 ? t('topbar.anim.emptyHint') : undefined}>{here === -1 ? '–' : here + 1} / {frames.length}</span>
					{!inCinema && <>{key('blank')}{key('copy')}</>}
					<div className="nu-speeds" role="radiogroup" aria-label={t('topbar.anim.speed')}>
						{SPEEDS.map(fps => <button key={fps} type="button" className="nu-item" role="radio" data-key={`fps-${fps}`} aria-label={t('topbar.timelapse.fps', { n: fps })} aria-checked={state.animationFramerate === fps}>{fps}</button>)}
						<small>{t('topbar.anim.fps')}</small>
					</div>
					{key('order')}
					{key(inCinema ? 'flat' : 'onion')}
				</div>
			</div>
		</div>
	);
}
