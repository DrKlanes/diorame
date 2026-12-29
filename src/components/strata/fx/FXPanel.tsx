import React, { useState } from 'react';
import { useStrata } from '../StrataContext';
import type { PostProcessingEnabled, PostProcessingSettings } from '../../../types/strataTypes';
import { DiPill, DiPanel, DiActionButton, Ico } from '../../../design-system';
import { T, TYPE, RADIUS, dk, SPACE } from '../../../design-system/tokens';
import { useTheme } from '../../../design-system/useTheme';
import { useTranslation } from '../../../i18n';
import { analytics } from '../../../analytics/analytics';
import { toast } from 'sonner';
import { FXRow } from './FXRow';
import { SuperRisoBlock } from './SuperRisoBlock';
import { isWebGL2Available } from '../canvas/superRiso/flag';
import { setSuperRisoSessionOff } from '../canvas/superRiso/failure';
import { useSuperRisoSessionOff } from '../../../hooks/useSuperRisoSessionOff';
import { useIsStandalone } from '../../../hooks/useIsStandalone';
import { useIsCameraBarCompact, useIsCameraBarNarrow } from '../../../hooks/useIsCameraBarCompact';
import { useIsAnimationBarStacked } from '../../../hooks/useTopBarRoom';
import { rightPanelInsets, CAMERA_BAR_HEIGHT, NEW_CORNER } from '../../../utils/panelLayout';

const STORAGE_KEY = 'diorame-fx-expanded';

// ── Types ────────────────────────────────────────────────────────────────────
// All visible strings carry i18n keys (resolved via t() in FXRow at render time).
// Option values are stable internal identifiers (numeric or canonical string).

type DiscreteOption = { value: number; labelKey: string };
type CompositeOption = { value: 'circle' | 'square' | 'stroke'; labelKey: string };

type FXEntry = {
	fxKey: keyof PostProcessingEnabled;
	iconName: string;
	labelKey: string;
	level: 1 | 'special' | 'bipolar' | 'discrete' | 'composite' | 'pixel' | 'dof' | 'ink';
	valueKey?: keyof PostProcessingSettings;
	discreteOptions?: DiscreteOption[];
	compositeOptions?: CompositeOption[];
};

const TEXTURE_FX: FXEntry[] = [
	{ fxKey: 'grain',  iconName: 'fx-grain',  labelKey: 'fx.texture.grain.label',  level: 1, valueKey: 'grain' },
	{ fxKey: 'grunge', iconName: 'fx-grunge', labelKey: 'fx.texture.grunge.label', level: 'discrete', valueKey: 'grungeIntensity', discreteOptions: [
		{ value: 0,   labelKey: 'fx.intensity.subtle'  },
		{ value: 0.5, labelKey: 'fx.intensity.medium'  },
		{ value: 1,   labelKey: 'fx.intensity.intense' },
	]},
	{ fxKey: 'riso',   iconName: 'fx-riso',   labelKey: 'fx.texture.riso.label',   level: 1, valueKey: 'riso' },
];

const LENS_FX: FXEntry[] = [
	{ fxKey: 'vignette',            iconName: 'fx-vignette',   labelKey: 'fx.lens.vignette.label',      level: 1,         valueKey: 'vignette' },
	{ fxKey: 'chromaticAberration', iconName: 'fx-chroma',     labelKey: 'fx.lens.chromaticAb.label',   level: 1,         valueKey: 'chromaticAberration' },
	{ fxKey: 'distortion',          iconName: 'fx-distortion', labelKey: 'fx.lens.distortion.label',    level: 'bipolar', valueKey: 'distortion' },
	{ fxKey: 'glow',                iconName: 'fx-glow',       labelKey: 'fx.lens.glow.label',          level: 1,         valueKey: 'glow' },
	{ fxKey: 'dof',                 iconName: 'fx-dof',        labelKey: 'fx.lens.dof.label',           level: 'dof',     valueKey: 'dof' },
];

const ATMOSPHERE_FX: FXEntry[] = [
	{ fxKey: 'fog',       iconName: 'fx-fog',       labelKey: 'fx.atmosphere.fog.label',        level: 1, valueKey: 'fog' },
	{ fxKey: 'particles', iconName: 'fx-particles', labelKey: 'fx.atmosphere.particles.label',  level: 'composite', valueKey: 'particles', compositeOptions: [
		{ value: 'circle', labelKey: 'fx.particles.circle' },
		{ value: 'square', labelKey: 'fx.particles.square' },
		{ value: 'stroke', labelKey: 'fx.particles.stroke' },
	]},
	{ fxKey: 'wiggle',    iconName: 'fx-wiggle',    labelKey: 'fx.atmosphere.stopMotion.label', level: 'discrete',  valueKey: 'wiggle', discreteOptions: [
		{ value: 0,   labelKey: 'fx.intensity.light'  },
		{ value: 0.5, labelKey: 'fx.intensity.medium' },
		{ value: 1,   labelKey: 'fx.intensity.heavy'  },
	]},
	{ fxKey: 'livingInk', iconName: 'fx-living-ink', labelKey: 'fx.atmosphere.livingInk.label', level: 'ink' },
	{ fxKey: 'pixelArt',  iconName: 'fx-pixel',     labelKey: 'fx.atmosphere.pixelArt.label',   level: 'pixel' },
];

/** With the new interface these are in its row at the bottom (newui/cinema/effects.ts), and not here. */
export const IN_ROW: ReadonlySet<keyof PostProcessingEnabled> = new Set(['grain', 'grunge', 'riso', 'vignette', 'chromaticAberration', 'distortion', 'glow', 'fog', 'wiggle']);

// Local helper: master FX button — larger size + outline to distinguish from FX row icons
function FXMasterBtn({ dark, active, onClick }: { dark: boolean; active: boolean; onClick: () => void }) {
	const { t } = useTranslation();
	const [hov, setHov] = useState(false);
	const bg = active
		? dk(dark, T.purple10, T.purple20)
		: hov
			? dk(dark, 'rgba(0,0,0,0.05)', 'rgba(255,255,255,0.09)')
			: dk(dark, 'rgba(0,0,0,0.03)', 'rgba(255,255,255,0.05)');
	const outline = active
		? 'inset 0 0 0 1.5px rgba(154, 15, 249, 0.40)'
		: 'inset 0 0 0 1px rgba(154, 15, 249, 0.18)';
	return (
		<button
			onClick={onClick}
			// Immediate action — no focus retention, or the global Space/Enter shortcuts
			// stay disabled afterwards. See DiActionButton.
			onMouseDown={(e) => e.preventDefault()}
			onPointerEnter={() => setHov(true)}
			onPointerLeave={() => setHov(false)}
			title={t('fx.panel.toggleAll')}
			style={{
				width: 35,
				height: 35,
				borderRadius: RADIUS.iconBtn,
				border: 'none',
				background: bg as string,
				boxShadow: outline,
				cursor: 'pointer',
				display: 'flex',
				alignItems: 'center',
				justifyContent: 'center',
				transition: 'background 0.1s',
				flexShrink: 0,
			}}
		>
			<Ico name="sparkles" size={21} color={active ? dk(dark, T.purple, T.purpleLight) as string : dk(dark, T.muted, T.textDarkMuted) as string} />
		</button>
	);
}

const PillHSep = ({ dark }: { dark: boolean }) => (
	<div style={{
		width: 22,
		height: 1,
		backgroundColor: dk(dark, T.border, T.borderDark),
		alignSelf: 'center',
		flexShrink: 0,
	}} />
);

const PanelHSep = ({ dark }: { dark: boolean }) => (
	<div style={{
		width: '100%',
		height: 1,
		backgroundColor: dk(dark, T.border, T.borderDark),
		flexShrink: 0,
		margin: '3px 0',
	}} />
);

const GroupLabel = ({ dark, label }: { dark: boolean; label: string }) => (
	<span style={{
		fontFamily: TYPE.numericValue.family,
		fontWeight: TYPE.numericValue.weight,
		fontSize: TYPE.numericValue.size,
		color: dk(dark, T.muted, T.textDarkMuted),
		letterSpacing: '0.05em',
		padding: '3px 10px 1px',
		display: 'block',
	}}>
		{label}
	</span>
);

/** `isNew`: with the new interface, its bottom is the corner of the cameras (newui/cinema/), and what is in its row is not here. */
export function FXPanel({ isNew = false }: { isNew?: boolean }) {
	const { state, dispatch } = useStrata();
	const { dark } = useTheme();
	const { t } = useTranslation();
	const [isExpanded, setIsExpanded] = useState(() => {
		try { return localStorage.getItem(STORAGE_KEY) === 'true'; }
		catch { return false; }
	});
	const isStandalone = useIsStandalone();
	const isCameraBarCompact = useIsCameraBarCompact();
	// Only on an upright tablet does the panel reach under the row of the animation controls.
	const isBarStacked = useIsAnimationBarStacked(), isCameraBarNarrow = useIsCameraBarNarrow();
	const underAnimationRow = isBarStacked && isCameraBarNarrow;
	const superRisoSessionOff = useSuperRisoSessionOff();

	if (state.mode !== 'cinematic') return null;
	if (state.isUIHidden) return null;

	const { fxMasterEnabled } = state;
	// After an engine failure Super Riso shows off for the session while the project keeps its setting (failure.ts).
	const px = superRisoSessionOff ? { ...state.postProcessingEnabled, superRiso: false } : state.postProcessingEnabled;
	const snap = state.postProcessingSnapshot;
	const hasSnapshot = snap !== null;
	// Con la fila de la interfaz nueva (newui/cinema/EffectRow.tsx), unico punto que decide si un FX cuenta como "aplicado".
	// TOGGLE_FX es bidireccional: solo cuenta al ENCENDER (px[key] es el estado previo).
	// TOGGLE_FX_MASTER queda fuera a proposito: encender un bloque entero no es
	// aplicar un FX concreto.
	const toggleFx = (key: keyof typeof px) => {
		if (key === 'superRiso' && !px.superRiso && !isWebGL2Available()) {
			toast.warning(t('fx.superRiso.noWebgl2'));
			return;
		}
		if (key === 'superRiso' && superRisoSessionOff) {
			// Switching it on again: the project still has it on (nothing to dispatch) unless Riso took its place meanwhile.
			setSuperRisoSessionOff(false);
			if (state.postProcessingEnabled.superRiso) { analytics.filterApplied(key); return; }
		}
		dispatch({ type: 'TOGGLE_FX', payload: key });
		if (!px[key]) analytics.filterApplied(key);
	};

	const fxClick = (key: keyof typeof px) => hasSnapshot
		? () => dispatch({ type: 'TOGGLE_FX_MASTER' })
		: () => toggleFx(key);

	const toggle = (expanded: boolean) => {
		setIsExpanded(expanded);
		try { localStorage.setItem(STORAGE_KEY, String(expanded)); }
		catch {}
	};

	const isHere = ({ fxKey }: Pick<FXEntry, 'fxKey'>) => !isNew || !IN_ROW.has(fxKey);
	const texture = TEXTURE_FX.filter(isHere), lens = LENS_FX.filter(isHere), atmosphere = ATMOSPHERE_FX.filter(isHere);

	const insets = rightPanelInsets(isNew ? NEW_CORNER - SPACE.edge : isCameraBarCompact ? CAMERA_BAR_HEIGHT.compact : CAMERA_BAR_HEIGHT.wide, isStandalone, underAnimationRow && state.isAnimationMode);

	if (isExpanded) {
		return (
			// The wrapper spans the free band between the TopBar and the camera bar (utils/panelLayout.ts): the panel is
			// centred in it and never taller than it. Only the panel takes pointer events.
			<div style={{ position: 'absolute', top: insets.top, bottom: insets.bottom, right: SPACE.edge, zIndex: 50, display: 'flex', alignItems: 'center', pointerEvents: 'none' }}>
				<DiPanel dark={dark} width={248} radius={RADIUS.panel} padding="10px" style={{ gap: 0, maxHeight: '100%', overflow: 'hidden', display: 'flex', flexDirection: 'column', pointerEvents: 'auto' }}>
					<div style={{ display: 'flex', alignItems: 'center', marginBottom: 4, flexShrink: 0 }}>
						<span style={{
							fontFamily: TYPE.panelHeader.family,
							fontWeight: TYPE.panelHeader.weight,
							fontSize: TYPE.panelHeader.size,
							letterSpacing: TYPE.panelHeader.letterSpacing,
							textTransform: TYPE.panelHeader.textTransform,
							color: dk(dark, T.dark, T.textDark),
							flex: 1,
						}}>
							{t('fx.panel.header')}
						</span>
						{!fxMasterEnabled && (
							<> · <span style={{
								fontFamily: TYPE.numericValue.family,
								fontSize: TYPE.numericValue.size,
								fontWeight: 600,
								color: dk(dark, T.danger, T.dangerDark),
								marginRight: 4,
								flexShrink: 0,
							}}>{t('common.off')}</span></>
						)}
						<div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
							<FXMasterBtn dark={dark} active={fxMasterEnabled && Object.values(px).some(v => v)} onClick={() => dispatch({ type: 'TOGGLE_FX_MASTER' })} />
							<DiActionButton name="chevron-right" onClick={() => toggle(false)} dark={dark} tooltip={t('fx.panel.collapse')} />
						</div>
					</div>
					<PanelHSep dark={dark} />
					<div className="di-panel-scroll" style={{ overflowY: 'auto', flex: '1 1 auto', minHeight: 0 }}>
					{texture.length > 0 && <>
					<GroupLabel dark={dark} label={t('fx.group.texture')} />
					<div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
						{texture.map(({ fxKey, iconName, labelKey, level, valueKey, discreteOptions, compositeOptions }) => (
							<FXRow key={fxKey} fxKey={fxKey} iconName={iconName} labelKey={labelKey}
								isActive={!!px[fxKey]} dark={dark}
								onToggle={() => toggleFx(fxKey)}
								level={level} valueKey={valueKey}
								discreteOptions={discreteOptions} compositeOptions={compositeOptions} />
						))}
					</div>
					<PanelHSep dark={dark} />
					</>}
					{lens.length > 0 && <>
					<GroupLabel dark={dark} label={t('fx.group.lens')} />
					<div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
						{lens.map(({ fxKey, iconName, labelKey, level, valueKey, discreteOptions, compositeOptions }) => (
							<FXRow key={fxKey} fxKey={fxKey} iconName={iconName} labelKey={labelKey}
								isActive={!!px[fxKey]} dark={dark}
								onToggle={() => toggleFx(fxKey)}
								level={level} valueKey={valueKey}
								discreteOptions={discreteOptions} compositeOptions={compositeOptions} />
						))}
					</div>
					<PanelHSep dark={dark} />
					</>}
					{atmosphere.length > 0 && <>
					<GroupLabel dark={dark} label={t('fx.group.atmosphere')} />
					<div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
						{atmosphere.map(({ fxKey, iconName, labelKey, level, valueKey, discreteOptions, compositeOptions }) => (
							<FXRow key={fxKey} fxKey={fxKey} iconName={iconName} labelKey={labelKey}
								isActive={!!px[fxKey]} dark={dark}
								onToggle={() => toggleFx(fxKey)}
								level={level} valueKey={valueKey}
								discreteOptions={discreteOptions} compositeOptions={compositeOptions} />
						))}
					</div>
					<PanelHSep dark={dark} />
					</>}
					<GroupLabel dark={dark} label={t('fx.group.superRiso')} />
					<SuperRisoBlock dark={dark} isActive={px.superRiso} onToggle={() => toggleFx('superRiso')} />
					</div>
				</DiPanel>
			</div>
		);
	}

	return (
		<div style={isNew
			? { position: 'absolute', top: insets.top, bottom: insets.bottom, right: SPACE.edge, zIndex: 50, display: 'flex', alignItems: 'center', pointerEvents: 'none' }
			: { position: 'absolute', top: '50%', right: SPACE.edge, transform: 'translateY(-50%)', zIndex: 50 }}>
			<DiPill dark={dark} padding="8px 0" gap={2}
				style={{ flexDirection: 'column', width: 40, height: 'auto', pointerEvents: isNew ? 'auto' : undefined } as React.CSSProperties}
			>
				<FXMasterBtn dark={dark} active={fxMasterEnabled && Object.values(px).some(v => v)} onClick={() => dispatch({ type: 'TOGGLE_FX_MASTER' })} />
				<PillHSep dark={dark} />
				<DiActionButton name="chevron-left" onClick={() => toggle(true)} dark={dark} tooltip={t('fx.panel.expand')} />
				<div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, width: 40, opacity: hasSnapshot ? 0.5 : 1 }}>
				{texture.length > 0 && <PillHSep dark={dark} />}
				{isHere({ fxKey: 'grain' }) && <DiActionButton name="fx-grain"     onClick={fxClick('grain')} dark={dark} active={snap ? snap.grain : px.grain}  tooltip={t('fx.texture.grain.tooltip')} />}
				{isHere({ fxKey: 'grunge' }) && <DiActionButton name="fx-grunge"    onClick={fxClick('grunge')} dark={dark} active={snap ? snap.grunge : px.grunge} tooltip={t('fx.texture.grunge.tooltip')} />}
				{isHere({ fxKey: 'riso' }) && <DiActionButton name="fx-riso"      onClick={fxClick('riso')} dark={dark} active={snap ? snap.riso : px.riso}   tooltip={t('fx.texture.riso.tooltip')} />}
				{lens.length > 0 && <PillHSep dark={dark} />}
				{isHere({ fxKey: 'vignette' }) && <DiActionButton name="fx-vignette"   onClick={fxClick('vignette')} dark={dark} active={snap ? snap.vignette : px.vignette}            tooltip={t('fx.lens.vignette.tooltip')} />}
				{isHere({ fxKey: 'chromaticAberration' }) && <DiActionButton name="fx-chroma"     onClick={fxClick('chromaticAberration')} dark={dark} active={snap ? snap.chromaticAberration : px.chromaticAberration} tooltip={t('fx.lens.chromaticAb.tooltip')} />}
				{isHere({ fxKey: 'distortion' }) && <DiActionButton name="fx-distortion" onClick={fxClick('distortion')} dark={dark} active={snap ? snap.distortion : px.distortion}          tooltip={t('fx.lens.distortion.tooltip')} />}
				{isHere({ fxKey: 'glow' }) && <DiActionButton name="fx-glow"       onClick={fxClick('glow')} dark={dark} active={snap ? snap.glow : px.glow}                tooltip={t('fx.lens.glow.tooltip')} />}
				<DiActionButton name="fx-dof"        onClick={fxClick('dof')} dark={dark} active={snap ? snap.dof : px.dof}                 tooltip={t('fx.lens.dof.tooltip')} />
				{atmosphere.length > 0 && <PillHSep dark={dark} />}
				{isHere({ fxKey: 'fog' }) && <DiActionButton name="fx-fog"       onClick={fxClick('fog')} dark={dark} active={snap ? snap.fog : px.fog}       tooltip={t('fx.atmosphere.fog.tooltip')} />}
				<DiActionButton name="fx-particles" onClick={fxClick('particles')} dark={dark} active={snap ? snap.particles : px.particles} tooltip={t('fx.atmosphere.particles.tooltip')} />
				{isHere({ fxKey: 'wiggle' }) && <DiActionButton name="fx-wiggle"    onClick={fxClick('wiggle')} dark={dark} active={snap ? snap.wiggle : px.wiggle}    tooltip={t('fx.atmosphere.wiggle.tooltip')} />}
				<DiActionButton name="fx-living-ink" onClick={fxClick('livingInk')} dark={dark} active={snap ? !!snap.livingInk : !!px.livingInk} tooltip={t('fx.atmosphere.livingInk.tooltip')} />
				<DiActionButton name="fx-pixel"     onClick={fxClick('pixelArt')} dark={dark} active={snap ? snap.pixelArt : px.pixelArt}  tooltip={t('fx.atmosphere.pixelArt.tooltip')} />
				<PillHSep dark={dark} />
				<DiActionButton name="fx-super-riso" onClick={fxClick('superRiso')} dark={dark} active={snap ? snap.superRiso : px.superRiso} tooltip={t('fx.superRiso.tooltip')} />
				</div>
			</DiPill>
		</div>
	);
}
