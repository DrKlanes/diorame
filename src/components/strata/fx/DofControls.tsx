// The DoF row, expanded: intensity, the focus mode (Free / Lock / Sweep) and the mode's control — the Z plane, the
// locked layer, or the time on each layer of the sweep (canvas/dofSweep.ts).
import { useStrata } from '../StrataContext';
import { DiActionButton } from '../../../design-system';
import { T, TYPE, dk } from '../../../design-system/tokens';
import { useTranslation } from '../../../i18n';
import { RowHeader, RowSegment, RowSlider, stopProp, SubControlBlock, formatZPlane } from './fxSubControl';
import { DOF_SWEEP_HOLD_MIN, DOF_SWEEP_HOLD_MAX } from '../canvas/dofSweep';

type FocusMode = 'free' | 'lock' | 'sweep';

interface DofControlsProps {
	dark: boolean;
	label: string;
	iconName: string;
	accentColor: string;
	isMuted: boolean;
}

export function DofControls({ dark, label, iconName, accentColor, isMuted }: DofControlsProps) {
	const { state, dispatch } = useStrata();
	const { t, language } = useTranslation();
	const dofIntensity = state.postProcessing.dof;
	const focusDist = state.postProcessing.focusDist;
	const focusTargetLayer = state.postProcessing.focusTargetLayer;
	const hold = state.postProcessing.focusSweepHold;
	const mode: FocusMode = state.postProcessing.focusSweep === 1 ? 'sweep' : focusTargetLayer === -1 ? 'free' : 'lock';
	const set = (fx: 'dof' | 'focusDist' | 'focusTargetLayer' | 'focusSweep' | 'focusSweepHold', value: number) =>
		dispatch({ type: 'SET_FX_INTENSITY', payload: { fx, value } });
	return (
		<div style={{ display: 'flex', flexDirection: 'column', gap: 8, width: '100%', pointerEvents: isMuted ? 'none' : undefined }}>
			<RowHeader iconName={iconName} label={label} value={Math.round(dofIntensity * 100)} accentColor={accentColor} />
			<RowSlider dark={dark} value={dofIntensity} min={0} max={1} step={0.01}
				onChange={v => set('dof', v)} />
			<div style={{ height: 1, width: '100%', backgroundColor: dk(dark, T.border, T.borderDark), margin: '4px 0' }} />
			<RowSegment<FocusMode>
				dark={dark}
				options={[
					{ value: 'free', label: t('fx.dof.free') },
					{ value: 'lock', label: t('fx.dof.lock') },
					{ value: 'sweep', label: t('fx.dof.sweep'), tooltip: t('fx.dof.sweep.tooltip') },
				]}
				value={mode}
				onChange={(v) => {
					if (v === mode) return;
					if (v === 'sweep') { set('focusSweep', 1); return; }
					if (mode === 'sweep') set('focusSweep', 0);
					// Lock from the sweep keeps the layer it had; from Free it takes the current one, as before.
					if (v === 'free') set('focusTargetLayer', -1);
					else if (focusTargetLayer === -1) set('focusTargetLayer', state.currentLayerIndex);
				}}
			/>
			{mode === 'free' && (
				<SubControlBlock accentColor={accentColor} label={t('fx.subcontrol.zPlane')} value={formatZPlane(focusDist)} dark={dark}>
					<RowSlider centreTick={accentColor} dark={dark} value={focusDist} min={-5000} max={5000} step={50}
						onChange={v => set('focusDist', v)} />
				</SubControlBlock>
			)}
			{mode === 'lock' && (
				<SubControlBlock accentColor={accentColor} label={t('fx.subcontrol.layer')} value="" dark={dark}>
					<div style={{ display: 'flex', alignItems: 'center', gap: 8 }}
						onPointerDown={stopProp} onClick={stopProp}>
						<DiActionButton name="chevron-left" dark={dark}
							onClick={() => set('focusTargetLayer', Math.max(0, focusTargetLayer - 1))} />
						<span style={{ flex: 1, textAlign: 'center', fontFamily: TYPE.numericValue.family, fontWeight: TYPE.numericValue.weight, fontSize: TYPE.numericValue.size, color: accentColor }}>
							{t('fx.dof.layerDynamic', { n: focusTargetLayer + 1 })}
						</span>
						<DiActionButton name="chevron-right" dark={dark}
							onClick={() => set('focusTargetLayer', Math.min(state.totalLayers - 1, focusTargetLayer + 1))} />
					</div>
				</SubControlBlock>
			)}
			{mode === 'sweep' && (
				<SubControlBlock accentColor={accentColor} label={t('fx.subcontrol.sweepHold')} value={t('topbar.timelapse.seconds', { n: hold.toLocaleString(language) })} dark={dark}>
					<RowSlider dark={dark} value={hold} min={DOF_SWEEP_HOLD_MIN} max={DOF_SWEEP_HOLD_MAX} step={0.5}
						onChange={v => set('focusSweepHold', v)} />
				</SubControlBlock>
			)}
		</div>
	);
}
