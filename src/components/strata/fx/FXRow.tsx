import React from 'react';
import { useStrata } from '../StrataContext';
import type { PostProcessingSettings, PostProcessingEnabled } from '../../../types/strataTypes';
import { Ico, DiMiniSlider, DiSegmentControl } from '../../../design-system';
import { T, TYPE, RADIUS, dk } from '../../../design-system/tokens';
import { DiActionButton } from '../../../design-system';
import { useTranslation } from '../../../i18n';
import { stopProp, SubControlBlock } from './fxSubControl';
// Its own chunk: the main one sits under the 1 MB precache guard (tools/build-guards). Precached, so it opens at once.
const DofControls = React.lazy(() => import('./DofControls').then(m => ({ default: m.DofControls })));
const LivingInkControls = React.lazy(() => import('./LivingInkControls').then(m => ({ default: m.LivingInkControls })));

// ── Pixel Art depth mapping ──────────────────────────────────────────
// Values are i18n keys, resolved via t() at render time.
// If a depth value falls outside this map, fallback to literal '?' (defensive).
const DEPTH_LABEL_MAP: Record<number, string> = {
	2:  'fx.depth.1bit',
	4:  'fx.depth.cga',
	6:  'fx.depth.8color',
	8:  'fx.depth.retro',
	10: 'fx.depth.hiColor',
	12: 'fx.depth.pocket',
	14: 'fx.depth.stylized',
	16: 'fx.depth.original',
};

type DiscreteOption = { value: number; labelKey: string };
type CompositeOption = { value: 'circle' | 'square' | 'stroke'; labelKey: string };

// ── Particle size presets ─────────────────────────────────────────────
// value = scale of the particle radius. 1 is the default size.
const PARTICLE_SIZES: readonly DiscreteOption[] = [
	{ value: 0.4,  labelKey: 'fx.particles.size.fine' },
	{ value: 0.65, labelKey: 'fx.particles.size.small' },
	{ value: 1,    labelKey: 'fx.particles.size.medium' },
	{ value: 1.5,  labelKey: 'fx.particles.size.large' },
];

// ── Helpers ─────────────────────────────────────────────────────────
// stopProp, SubControlBlock and formatZPlane: fxSubControl.tsx (v3.30, with the DoF block moved to DofControls.tsx).
const findClosestOption = (value: number, options: DiscreteOption[]): DiscreteOption =>
	options.reduce((closest, opt) =>
		Math.abs(opt.value - value) < Math.abs(closest.value - value) ? opt : closest
	);

const formatBipolar = (v: number) => {
	const snapped = Math.abs(v) < 0.005 ? 0 : v;
	if (snapped === 0) return '0.00';
	return snapped > 0 ? `+${snapped.toFixed(2)}` : snapped.toFixed(2);
};

interface FXRowProps {
	fxKey: keyof PostProcessingEnabled;
	iconName: string;
	labelKey: string;
	isActive: boolean;
	dark: boolean;
	onToggle: () => void;
	level?: 1 | 'special' | 'bipolar' | 'discrete' | 'composite' | 'pixel' | 'dof' | 'ink';
	valueKey?: keyof PostProcessingSettings;
	discreteOptions?: DiscreteOption[];
	compositeOptions?: CompositeOption[];
}

export function FXRow({ fxKey, iconName, labelKey, isActive, dark, onToggle, level = 'special', valueKey, discreteOptions, compositeOptions }: FXRowProps) {
	const { state, dispatch } = useStrata();
	const { t } = useTranslation();
	const sliderValue = (level === 1 && valueKey) ? (state.postProcessing[valueKey] as number) : 0;

	// Master-OFF snapshot: preserve config UI but muted + click-to-wake.
	const snapshot = state.postProcessingSnapshot;
	const hasSnapshot = snapshot !== null;
	const wasInSnapshot = hasSnapshot && snapshot[fxKey] === true;
	const showExpanded = isActive || wasInSnapshot;
	const isMuted = hasSnapshot;  // whole panel dims when master OFF
	const accentColor = isMuted ? (dk(dark, T.muted, T.textDarkMuted) as string) : T.purple;
	const handleClick = hasSnapshot ? () => dispatch({ type: 'TOGGLE_FX_MASTER' }) : onToggle;

	const tint = isActive ? T.purple : dk(dark, T.dark, T.textDark) as string;
	const flatTint = isMuted ? (dk(dark, T.muted, T.textDarkMuted) as string) : tint;
	const label = t(labelKey);

	const expandedBtnStyle = {
		display: 'flex',
		width: '100%',
		padding: '8px 10px',
		borderRadius: RADIUS.iconBtn,
		background: isMuted ? 'transparent' : dk(dark, T.purple10, T.purple20),
		border: 'none',
		cursor: 'pointer',
		textAlign: 'left' as const,
		boxSizing: 'border-box' as const,
		opacity: isMuted ? 0.5 : 1,
	};
	const headerRowStyle = { display: 'flex', alignItems: 'center', gap: 10 };
	const colStyle: React.CSSProperties = { display: 'flex', flexDirection: 'column' as const, gap: 6, width: '100%', pointerEvents: isMuted ? 'none' : undefined };

	// --- Level 1: header + slider (0–1) ---
	if (showExpanded && level === 1 && valueKey) {
		return (
			<button onClick={handleClick} onMouseDown={(e) => e.preventDefault()} style={expandedBtnStyle}>
				<div style={colStyle}>
					<div style={headerRowStyle}>
						<Ico name={iconName} size={16} color={accentColor} />
						<span style={{ flex: 1, fontFamily: TYPE.controlLabel.family, fontWeight: TYPE.controlLabel.weight, fontSize: TYPE.controlLabel.size, color: accentColor }}>
							{label}
						</span>
						<span style={{ fontFamily: TYPE.numericValue.family, fontWeight: TYPE.numericValue.weight, fontSize: TYPE.numericValue.size, color: accentColor }}>
							{Math.round(sliderValue * 100)}
						</span>					</div>
					<div onPointerDown={stopProp} onClick={stopProp} onMouseDown={stopProp}>
						<DiMiniSlider dark={dark} value={sliderValue} min={0} max={1} step={0.01}
							onChange={v => dispatch({ type: 'SET_FX_INTENSITY', payload: { fx: valueKey, value: v } })} />
					</div>
				</div>
			</button>
		);
	}

	// --- Bipolar: header + bipolar slider (-1–1) + center tick ---
	if (showExpanded && level === 'bipolar' && valueKey) {
		const bv = state.postProcessing[valueKey] as number;
		return (
			<button onClick={handleClick} onMouseDown={(e) => e.preventDefault()} style={expandedBtnStyle}>
				<div style={colStyle}>
					<div style={headerRowStyle}>
						<Ico name={iconName} size={16} color={accentColor} />
						<span style={{ flex: 1, fontFamily: TYPE.controlLabel.family, fontWeight: TYPE.controlLabel.weight, fontSize: TYPE.controlLabel.size, color: accentColor }}>
							{label}
						</span>
						<span style={{ fontFamily: TYPE.numericValue.family, fontWeight: TYPE.numericValue.weight, fontSize: TYPE.numericValue.size, color: accentColor }}>
							{formatBipolar(bv)}
						</span>					</div>
					<div onPointerDown={stopProp} onClick={stopProp} onMouseDown={stopProp} style={{ position: 'relative' }}>
						<DiMiniSlider dark={dark} value={bv} min={-1} max={1} step={0.01}
							onChange={v => dispatch({ type: 'SET_FX_INTENSITY', payload: { fx: valueKey, value: v } })} />
						<div style={{ position: 'absolute', left: 'calc(50% - 0.5px)', top: 5, height: 4, width: 1, backgroundColor: accentColor, opacity: 0.4, pointerEvents: 'none' }} />
					</div>
				</div>
			</button>
		);
	}

	// --- Discrete: header + SegmentControl (no slider) ---
	// Numeric value identifiers; labels resolved via t() at render time.
	if (showExpanded && level === 'discrete' && valueKey && discreteOptions) {
		const dv = state.postProcessing[valueKey] as number;
		const currentValue = findClosestOption(dv, discreteOptions).value;
		return (
			<button onClick={handleClick} onMouseDown={(e) => e.preventDefault()} style={expandedBtnStyle}>
				<div style={colStyle}>
					<div style={headerRowStyle}>
						<Ico name={iconName} size={16} color={accentColor} />
						<span style={{ fontFamily: TYPE.controlLabel.family, fontWeight: TYPE.controlLabel.weight, fontSize: TYPE.controlLabel.size, color: accentColor }}>
							{label}
						</span>					</div>
					<div onPointerDown={stopProp} onClick={stopProp} style={{ borderRadius: RADIUS.segmentSmall + 2, overflow: 'hidden', background: dk(dark, T.white, T.panelDarkOpaque) }}>
						<DiSegmentControl<number>
							dark={dark}
							options={discreteOptions.map(o => ({ value: o.value, label: t(o.labelKey) }))}
							value={currentValue}
							onChange={(v) => dispatch({ type: 'SET_FX_INTENSITY', payload: { fx: valueKey, value: v } })}
							small
						/>
					</div>
				</div>
			</button>
		);
	}

	// --- Composite: header + slider (0–1) + SegmentControl for type ---
	// Internal identifier ('circle' | 'square' | 'stroke') used directly as segment value.
	if (showExpanded && level === 'composite' && valueKey && compositeOptions) {
		const cv = state.postProcessing[valueKey] as number;
		const pType = state.postProcessing.particleType;
		return (
			<button onClick={handleClick} onMouseDown={(e) => e.preventDefault()} style={expandedBtnStyle}>
				<div style={colStyle}>
					<div style={headerRowStyle}>
						<Ico name={iconName} size={16} color={accentColor} />
						<span style={{ flex: 1, fontFamily: TYPE.controlLabel.family, fontWeight: TYPE.controlLabel.weight, fontSize: TYPE.controlLabel.size, color: accentColor }}>
							{label}
						</span>
						<span style={{ fontFamily: TYPE.numericValue.family, fontWeight: TYPE.numericValue.weight, fontSize: TYPE.numericValue.size, color: accentColor }}>
							{Math.round(cv * 100)}
						</span>					</div>
					<div onPointerDown={stopProp} onClick={stopProp} onMouseDown={stopProp}>
						<DiMiniSlider dark={dark} value={cv} min={0} max={1} step={0.01}
							onChange={v => dispatch({ type: 'SET_FX_INTENSITY', payload: { fx: valueKey, value: v } })} />
					</div>
					<div onPointerDown={stopProp} onClick={stopProp} style={{ borderRadius: RADIUS.segmentSmall + 2, overflow: 'hidden', background: dk(dark, T.white, T.panelDarkOpaque) }}>
						<DiSegmentControl<'circle' | 'square' | 'stroke'>
							dark={dark}
							options={compositeOptions.map(o => ({ value: o.value, label: t(o.labelKey) }))}
							value={pType}
							onChange={(v) => dispatch({ type: 'SET_PARTICLE_TYPE', payload: v })}
							small
						/>
					</div>
					<div onPointerDown={stopProp} onClick={stopProp} style={{ borderRadius: RADIUS.segmentSmall + 2, overflow: 'hidden', background: dk(dark, T.white, T.panelDarkOpaque) }}>
						<DiSegmentControl<number>
							dark={dark}
							options={PARTICLE_SIZES.map(o => ({ value: o.value, label: t(o.labelKey) }))}
							value={state.postProcessing.particleSize}
							onChange={(v) => dispatch({ type: 'SET_FX_INTENSITY', payload: { fx: 'particleSize', value: v } })}
							small
						/>
					</div>
				</div>
			</button>
		);
	}

	// --- Pixel: header + Size / Depth / Dither sub-controls ---
	if (showExpanded && level === 'pixel') {
		const sz = state.postProcessing.pixelArtSize;
		const dp = state.postProcessing.pixelArtDepth;
		const di = state.postProcessing.pixelArtDither;
		const depthKey = DEPTH_LABEL_MAP[dp];
		const depthLabel = depthKey ? t(depthKey) : '?';
		const ditherDisplay = di < 0.05 ? t('fx.dither.clean') : `${Math.round(di * 100)}%`;
		return (
			<button onClick={handleClick} onMouseDown={(e) => e.preventDefault()} style={expandedBtnStyle}>
				<div style={{ display: 'flex', flexDirection: 'column', gap: 8, width: '100%', pointerEvents: isMuted ? 'none' : undefined }}>
					<div style={headerRowStyle}>
						<Ico name={iconName} size={16} color={accentColor} />
						<span style={{ flex: 1, fontFamily: TYPE.controlLabel.family, fontWeight: TYPE.controlLabel.weight, fontSize: TYPE.controlLabel.size, color: accentColor }}>
							{label}
						</span>					</div>
					<SubControlBlock accentColor={accentColor} label={t('fx.subcontrol.size')} value={`${sz}px`} dark={dark}>
						<div onPointerDown={stopProp} onClick={stopProp} onMouseDown={stopProp}>
							<DiMiniSlider dark={dark} value={sz} min={2} max={12} step={1}
								onChange={v => dispatch({ type: 'SET_FX_INTENSITY', payload: { fx: 'pixelArtSize', value: v } })} />
						</div>
					</SubControlBlock>
					<SubControlBlock accentColor={accentColor} label={t('fx.subcontrol.depth')} value="" dark={dark}>
						<div style={{ display: 'flex', alignItems: 'center', gap: 8 }}
							onPointerDown={stopProp} onClick={stopProp}>
							<DiActionButton name="chevron-left" dark={dark}
								onClick={() => dispatch({ type: 'SET_FX_INTENSITY', payload: { fx: 'pixelArtDepth', value: Math.max(2, dp - 2) } })} />
							<span style={{ flex: 1, textAlign: 'center', fontFamily: TYPE.numericValue.family, fontWeight: TYPE.numericValue.weight, fontSize: TYPE.numericValue.size, color: accentColor }}>
								{depthLabel}
							</span>
							<DiActionButton name="chevron-right" dark={dark}
								onClick={() => dispatch({ type: 'SET_FX_INTENSITY', payload: { fx: 'pixelArtDepth', value: Math.min(16, dp + 2) } })} />
						</div>
					</SubControlBlock>
					<SubControlBlock accentColor={accentColor} label={t('fx.subcontrol.dither')} value={ditherDisplay} dark={dark}>
						<div onPointerDown={stopProp} onClick={stopProp} onMouseDown={stopProp}>
							<DiMiniSlider dark={dark} value={di} min={0} max={1} step={0.1}
								onChange={v => dispatch({ type: 'SET_FX_INTENSITY', payload: { fx: 'pixelArtDither', value: v } })} />
						</div>
					</SubControlBlock>
				</div>
			</button>
		);
	}

	// --- DoF: header + intensity + Free/Lock/Sweep and its control (DofControls.tsx, v3.30) ---
	if (showExpanded && level === 'dof') {
		return (
			<button onClick={handleClick} onMouseDown={(e) => e.preventDefault()} style={expandedBtnStyle}>
				<React.Suspense fallback={null}><DofControls dark={dark} label={label} iconName={iconName} accentColor={accentColor} isMuted={isMuted} headerRowStyle={headerRowStyle} /></React.Suspense>
			</button>
		);
	}

	// --- «Tinta viva»: header + strength + rhythm, and a line when the drawing has no Ink stroke (LivingInkControls.tsx) ---
	if (showExpanded && level === 'ink') {
		return (
			<button onClick={handleClick} onMouseDown={(e) => e.preventDefault()} style={expandedBtnStyle}>
				<React.Suspense fallback={null}><LivingInkControls dark={dark} label={label} iconName={iconName} accentColor={accentColor} isMuted={isMuted} headerRowStyle={headerRowStyle} /></React.Suspense>
			</button>
		);
	}

	// --- Flat row: inactive or special (placeholder) ---
	return (
		<button
			onClick={handleClick}
			// Immediate action — no focus retention, or the global Space/Enter shortcuts
			// stay disabled afterwards. See DiActionButton.
			onMouseDown={(e) => e.preventDefault()}
			style={{
				display: 'flex',
				alignItems: 'center',
				gap: 10,
				width: '100%',
				padding: '8px 10px',
				borderRadius: RADIUS.iconBtn,
				background: isActive ? dk(dark, T.purple10, T.purple20) : 'transparent',
				border: 'none',
				cursor: 'pointer',
				textAlign: 'left',
				boxSizing: 'border-box',
				opacity: isMuted ? 0.5 : 1,
			}}
		>
			<Ico name={iconName} size={16} color={flatTint} />
			<span style={{
				fontFamily: TYPE.controlLabel.family,
				fontWeight: TYPE.controlLabel.weight,
				fontSize: TYPE.controlLabel.size,
				color: flatTint,
				flexShrink: 0,
			}}>
				{label}
			</span>
		</button>
	);
}
