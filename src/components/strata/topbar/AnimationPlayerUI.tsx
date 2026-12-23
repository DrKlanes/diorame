import { useState, useEffect } from 'react';
import { useStrata } from '../StrataContext';
import { useTheme } from '../../../design-system/useTheme';
import { DiPill, DiVSep, DiActionButton, DiSegmentControl } from '../../../design-system';
import { T, TYPE, dk } from '../../../design-system/tokens';
import { MAX_LAYERS } from '../../../constants/layers';
import { getAnimationFrames } from '../../../utils/animationFrames';
import { isFlatView } from '../../../utils/flatView';
import { useTranslation } from '../../../i18n';
import { OffReason } from '../OffReason';

const FPS_OPTIONS = [4, 6, 8, 12];

export function AnimationPlayerUI() {
	const { state, dispatch } = useStrata();
	const { dark } = useTheme();
	const { t } = useTranslation();

	// All hooks before any early return (Rules of Hooks)
	const [isExpanded, setIsExpanded] = useState(state.isAnimationMode);

	// Sync: if animation mode changes externally, keep expand state in sync
	useEffect(() => {
		setIsExpanded(state.isAnimationMode);
	}, [state.isAnimationMode]);

	const isCinematic = state.mode === 'cinematic';
	const isFlat = isFlatView(state);

	const handleBounceClick = () => {
		setIsExpanded(prev => !prev);
		dispatch({ type: 'TOGGLE_ANIMATION_MODE' });
	};

	const frames = getAnimationFrames(state);
	const currentPos = frames.indexOf(state.currentLayerIndex);
	const frameLabel = frames.length === 0
		? '– / 0'
		: `${currentPos === -1 ? '–' : currentPos + 1} / ${frames.length}`;

	const canAddFrame = state.totalLayers < MAX_LAYERS && !state.isAnimationPlaying;
	const canDuplicateFrame = frames.includes(state.currentLayerIndex) && canAddFrame;
	const mutedColor = dk(dark, T.muted, T.textDarkMuted) as string;
	const isPingpong = state.animationPlaybackMode === 'pingpong';

	return (
		<DiPill dark={dark} height={40} padding="0 6px" gap={2}>
			{/* Bounce icon — primary toggle: expand/collapse + animation mode (DRAW + CINEMA) */}
			<DiActionButton
				name="bounce"
				onClick={handleBounceClick}
				dark={dark}
				active={state.isAnimationMode}
				activeStyle="wash"
				iconSize={16}
				tooltip={t('topbar.anim.toggle')}
			/>

			{isExpanded && (
				<>
					<DiVSep dark={dark} />

					{/* Frame back — wraps in animation sequence, no create (diverges from [ shortcut) */}
					<DiActionButton
						name="frame-back"
						onClick={() => dispatch({ type: 'STEP_ANIMATION_FRAME', payload: -1 })}
						dark={dark}
						iconSize={16}
						tooltip={t('topbar.anim.frameBack')}
						shortcut=","
						disabled={state.isAnimationPlaying}
					/>

					<DiActionButton
						name={state.isAnimationPlaying ? 'pause' : 'play'}
						onClick={() => dispatch({ type: 'SET_ANIMATION_PLAYING', payload: !state.isAnimationPlaying })}
						dark={dark}
						active={state.isAnimationPlaying}
						activeStyle="wash"
						iconSize={16}
						tooltip={state.isAnimationPlaying ? t('topbar.anim.pause') : t('topbar.anim.play')}
						shortcut="P"
						disabled={frames.length < 2}
					/>

					{/* Frame forward — wraps in animation sequence, no create (diverges from ] shortcut) */}
					<DiActionButton
						name="frame-fwd"
						onClick={() => dispatch({ type: 'STEP_ANIMATION_FRAME', payload: 1 })}
						dark={dark}
						iconSize={16}
						tooltip={t('topbar.anim.frameForward')}
						shortcut="."
						disabled={state.isAnimationPlaying}
					/>

					<span title={frames.length < 2 ? t('topbar.anim.emptyHint') : undefined} style={{
						fontFamily: TYPE.numericValue.family,
						fontWeight: TYPE.numericValue.weight,
						fontSize: TYPE.numericValue.size,
						color: mutedColor,
						padding: '0 4px',
						userSelect: 'none',
						whiteSpace: 'nowrap',
					}}>
						{frameLabel}
					</span>

					{!isCinematic && (
						<>
						<DiActionButton
							name="plus"
							onClick={() => dispatch({ type: 'ADD_LAYER' })}
							dark={dark}
							iconSize={16}
							tooltip={t('topbar.anim.blankFrame')}
							shortcut="N"
							disabled={!canAddFrame}
						/>
						<DiActionButton
							name="duplicate"
							onClick={() => dispatch({ type: 'DUPLICATE_LAYER', payload: state.currentLayerIndex })}
							dark={dark}
							iconSize={16}
							tooltip={t('topbar.anim.newFrame')}
							shortcut="Shift+N"
							disabled={!canDuplicateFrame}
						/>
						</>
					)}

					<DiVSep dark={dark} />

					<DiSegmentControl<number>
						options={FPS_OPTIONS}
						value={state.animationFramerate}
						onChange={(v) => dispatch({ type: 'SET_ANIMATION_FRAMERATE', payload: v })}
						dark={dark}
						small={true}
					/>

					<DiVSep dark={dark} />

					{/* Loop / Ping-pong toggle — secondary: playback mode control */}
					<DiActionButton
						name={isPingpong ? 'anim-pingpong' : 'anim-loop'}
						onClick={() => dispatch({ type: 'TOGGLE_ANIMATION_PLAYBACK_MODE' })}
						dark={dark}
						active={isPingpong}
						activeStyle="wash"
						iconWeight="secondary"
						iconSize={16}
						tooltip={isPingpong ? t('topbar.anim.playbackPingpong') : t('topbar.anim.playbackLoop')}
					/>

					{/* Onion skin toggle — DRAW only, secondary: visual overlay control */}
					{!isCinematic && (
						<>
							<DiVSep dark={dark} />
							<DiActionButton
								name="onion"
								onClick={() => dispatch({ type: 'TOGGLE_ONION_SKIN' })}
								dark={dark}
								active={state.isOnionSkinEnabled}
								activeStyle="wash"
								iconWeight="secondary"
								iconSize={16}
								tooltip={t('topbar.anim.onionSkin')}
								shortcut="O"
							/>
						</>
					)}

					{/* Depth toggle — CINEMA only, secondary: render mode control */}
					{isCinematic && (
						<>
							<DiVSep dark={dark} />
							{/* The flat view is always flat: the toggle has nothing to switch there. */}
							<OffReason name={t('topbar.anim.flat')} reason={isFlat ? t('topbar.anim.flatView') : null}>
								<DiActionButton
									name={state.isAnimationFlatZ ? 'depth-off' : 'depth-on'}
									onClick={() => dispatch({ type: 'TOGGLE_ANIMATION_FLAT_Z' })}
									disabled={isFlat}
									dark={dark}
									active={state.isAnimationFlatZ}
									activeStyle="wash"
									iconWeight="secondary"
									iconSize={16}
									tooltip={isFlat ? undefined : t('topbar.anim.flat')}
									ariaLabel={t('topbar.anim.flat')}
								/>
							</OffReason>
						</>
					)}
				</>
			)}
		</DiPill>
	);
}
