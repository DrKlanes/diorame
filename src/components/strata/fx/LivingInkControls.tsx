// The «Tinta viva» row, expanded: how much the marks swell (Fuerza), how long they are (Tamaño de la mancha,
// 1 = the marks an Ink stroke is drawn with) and how often they change pose (Ritmo), and a line when the drawing has no Ink stroke for it
// to move (canvas/livingInk.ts). Three controls by Moisés's decision of 23 Dec 2026 (the brief asked for two).
import React from 'react';
import { useStrata } from '../StrataContext';
import { Ico, DiMiniSlider, DiSegmentControl } from '../../../design-system';
import { T, TYPE, RADIUS, dk } from '../../../design-system/tokens';
import { useTranslation } from '../../../i18n';
import { stopProp, SubControlBlock } from './fxSubControl';
import { isInkStroke } from '../canvas/livingInk';
import { INK_FORCE_MIN, INK_FORCE_MAX, INK_MARK_MIN, INK_MARK_MAX, INK_RATES } from '../canvas/livingInkFrame';

interface LivingInkControlsProps {
	dark: boolean;
	label: string;
	iconName: string;
	accentColor: string;
	isMuted: boolean;
	headerRowStyle: React.CSSProperties;
}

export function LivingInkControls({ dark, label, iconName, accentColor, isMuted, headerRowStyle }: LivingInkControlsProps) {
	const { state, dispatch } = useStrata();
	const { t, language } = useTranslation();
	const force = state.postProcessing.livingInk;
	const rate = INK_RATES.includes(state.postProcessing.livingInkRate) ? state.postProcessing.livingInkRate : INK_RATES[1];
	const hasInk = state.shapes.some(isInkStroke);
	const mark = state.postProcessing.livingInkMark;
	const set = (fx: 'livingInk' | 'livingInkRate' | 'livingInkMark', value: number) => dispatch({ type: 'SET_FX_INTENSITY', payload: { fx, value } });
	const forceText = force.toLocaleString(language, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
	const markText = mark.toLocaleString(language, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
	const rateText = (r: number) => r === 0 ? t('fx.livingInk.continuous') : t('fx.livingInk.perSecond', { n: r });
	const muted = dk(dark, T.muted, T.textDarkMuted) as string;
	return (
		<div style={{ display: 'flex', flexDirection: 'column', gap: 8, width: '100%', pointerEvents: isMuted ? 'none' : undefined }}>
			<div style={headerRowStyle}>
				<Ico name={iconName} size={16} color={accentColor} />
				<span style={{ flex: 1, fontFamily: TYPE.controlLabel.family, fontWeight: TYPE.controlLabel.weight, fontSize: TYPE.controlLabel.size, color: accentColor }}>
					{label}
				</span>
			</div>
			{!hasInk && (
				<span role="status" style={{ fontFamily: TYPE.controlLabel.family, fontSize: TYPE.numericValue.size, lineHeight: 1.35, color: muted }}>
					{t('fx.livingInk.noInk')}
				</span>
			)}
			<SubControlBlock accentColor={accentColor} label={t('fx.subcontrol.strength')} value={forceText} dark={dark}>
				<div onPointerDown={stopProp} onClick={stopProp} onMouseDown={stopProp}>
					<DiMiniSlider dark={dark} value={force} min={INK_FORCE_MIN} max={INK_FORCE_MAX} step={0.1}
						ariaLabel={t('fx.subcontrol.strength')}
						onChange={v => set('livingInk', Math.round(v * 10) / 10)} />
				</div>
			</SubControlBlock>
			<SubControlBlock accentColor={accentColor} label={t('fx.subcontrol.markSize')} value={markText} dark={dark}>
				<div onPointerDown={stopProp} onClick={stopProp} onMouseDown={stopProp}>
					<DiMiniSlider dark={dark} value={mark} min={INK_MARK_MIN} max={INK_MARK_MAX} step={0.05}
						ariaLabel={t('fx.subcontrol.markSize')}
						onChange={v => set('livingInkMark', Math.round(v * 20) / 20)} />
				</div>
			</SubControlBlock>
			<SubControlBlock accentColor={accentColor} label={t('fx.subcontrol.rhythm')} value={rateText(rate)} dark={dark}>
				<div role="radiogroup" aria-label={t('fx.subcontrol.rhythm')} onPointerDown={stopProp} onClick={stopProp} style={{ borderRadius: RADIUS.segmentSmall + 2, overflow: 'hidden', background: dk(dark, T.white, T.panelDarkOpaque) }}>
					<DiSegmentControl<number>
						dark={dark}
						small
						options={INK_RATES.map(r => ({ value: r, label: r === 0 ? t('fx.livingInk.continuous') : String(r), tooltip: r === 0 ? t('fx.livingInk.continuous.tooltip') : t('fx.livingInk.rate.tooltip', { n: r }) }))}
						value={rate}
						onChange={v => set('livingInkRate', v)}
					/>
				</div>
			</SubControlBlock>
		</div>
	);
}
