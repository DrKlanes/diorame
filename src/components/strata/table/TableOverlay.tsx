// The words and controls over Android's camera (WebXR's DOM overlay): the viewer's own, in the viewer's places. On iPhone and
// iPad they are Apple's, and the spacing control stands on the table itself (usdzSpread.ts).
import { forwardRef, useEffect, useState } from 'react';
import { Ico } from '../../../design-system';
import { T, TYPE } from '../../../design-system/tokens';
import { useTranslation } from '../../../i18n';
import { CloseButton } from '../viewer/CloseButton';
import { CHIP, ROUND, SOLID } from '../viewer/viewerStyles';
import type { ArHint } from './arTable';
import type { TablePick } from './tableFx';

const HINTS = { look: 'viewer.table.hint.look', help: 'viewer.table.hint.help', tap: 'viewer.table.hint.tap', plain: 'viewer.table.hint.plain', on: 'viewer.table.hint.on', adrift: 'viewer.table.hint.adrift' } as const;
const FX = [
	{ key: 'grunge', icon: 'fx-grunge', label: 'fx.texture.grunge.label' },
	{ key: 'particles', icon: 'fx-particles', label: 'fx.atmosphere.particles.label' },
	{ key: 'wiggle', icon: 'fx-wiggle', label: 'fx.atmosphere.stopMotion.label' },
	{ key: 'shadow', icon: 'table-shadow', label: 'viewer.table.shadow' },
] as const;
/** How long the «how to move it» line stays once the drawing is placed. */
const READ_MS = 7000;

type Props = {
	shown: boolean; hint: ArHint; bare: boolean; pick: TablePick;
	/** Long side, m; from the front layer to the back one, as a share of it. */
	measures: { size: number; spread: number };
	onPick: (pick: TablePick) => void; onSize: (metres: number) => void; onSpread: (share: number) => void;
	onDrop: () => void; onAgain: () => void; onExit: () => void;
};

export const TableOverlay = forwardRef<HTMLDivElement, Props>(function TableOverlay({ shown, hint, bare, pick, measures, onPick, onSize, onSpread, onDrop, onAgain, onExit }, ref) {
	const { t, language } = useTranslation();
	const [fxOpen, setFxOpen] = useState(false), [more, setMore] = useState(false), [read, setRead] = useState(false);
	useEffect(() => {
		setRead(false); setFxOpen(false);
		if (hint !== 'on') return;
		const timer = window.setTimeout(() => setRead(true), READ_MS);
		return () => window.clearTimeout(timer);
	}, [hint]);
	const placed = hint === 'on' || hint === 'adrift', there = hint === 'tap' || hint === 'plain';
	const said = <span role="status" style={{ font: `500 14px/1.4 ${TYPE.manrope}`, color: T.white, textShadow: '0 1px 6px rgba(0,0,0,0.8)', textAlign: 'center', maxWidth: 340 }}>{t(HINTS[hint])}</span>;
	const length = (m: number) => m < 1 ? `${Math.round(m * 100)} cm` : `${m.toLocaleString(language, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} m`;
	const slider = (label: string, icon: string, value: number, min: number, max: number, step: number, said: string, onChange: (v: number) => void) => (
		<label style={{ ...CHIP, flex: 1, minWidth: 0, cursor: 'default' }}>
			<Ico name={icon} size={18} />
			<input type="range" aria-label={label} aria-valuetext={said} title={label} min={min} max={max} step={step} value={value} onChange={e => onChange(Number(e.target.value))} style={{ flex: 1, minWidth: 0, touchAction: 'pan-x' }} />
			<span style={{ minWidth: 52, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{said}</span>
		</label>
	);
	return (
		<div ref={ref} data-table-overlay="" style={{ position: 'fixed', inset: 0, zIndex: 3, display: shown ? 'block' : 'none', touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none' }}>
			{!bare && <>
				<div style={{ position: 'absolute', top: 'max(12px, env(safe-area-inset-top))', left: 12, right: 12, display: 'flex', justifyContent: 'space-between' }}>
					<CloseButton onClick={onExit} />
					<button type="button" aria-expanded={fxOpen} aria-label={t('viewer.fx')} title={t('viewer.fx')} onClick={() => setFxOpen(o => !o)} style={ROUND}><Ico name="sparkles" size={20} /></button>
				</div>
				{fxOpen && <div style={{ position: 'absolute', top: 'calc(max(12px, env(safe-area-inset-top)) + 52px)', right: 12, display: 'grid', gap: 8 }}>
					{FX.map(f => (
						<button key={f.key} type="button" aria-pressed={pick[f.key]} onClick={() => onPick({ ...pick, [f.key]: !pick[f.key] })} style={{ ...(pick[f.key] ? SOLID : CHIP), justifyContent: 'flex-start' }}>
							<Ico name={f.icon} size={18} />{t(f.label)}
						</button>
					))}
				</div>}
				<div style={{ position: 'absolute', left: 12, right: 12, bottom: 'max(16px, env(safe-area-inset-bottom))', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
					{!read && said}
					{placed && <div style={{ width: '100%', maxWidth: 420, display: 'grid', gap: 10 }}>
						{more && <div style={{ display: 'flex' }}>{slider(t('viewer.table.spread'), 'layers', Math.min(2, measures.spread), 0, 2, 0.01, length(measures.spread * measures.size), onSpread)}</div>}
						<div style={{ display: 'flex', gap: 8 }}>
							{slider(t('viewer.table.size'), 'maximize', Math.min(2, measures.size), 0.1, 2, 0.01, length(measures.size), onSize)}
							<button type="button" aria-expanded={more} aria-label={t('viewer.table.spread')} title={t('viewer.table.spread')} onClick={() => setMore(m => !m)} style={more ? { ...SOLID, width: 44, padding: 0 } : ROUND}><Ico name="layers" size={20} /></button>
						</div>
					</div>}
					{there && <button type="button" onClick={onDrop} style={SOLID}><Ico name="table" size={18} />{t('viewer.table.drop')}</button>}
					{placed && <button type="button" onClick={onAgain} style={CHIP}><Ico name="target" size={18} />{t('viewer.table.again')}</button>}
				</div>
			</>}
			{/* The phone got lost with the controls put away: said all the same */}
			{bare && hint === 'adrift' && <div style={{ position: 'absolute', left: 12, right: 12, bottom: 'max(16px, env(safe-area-inset-bottom))', display: 'flex', justifyContent: 'center' }}>{said}</div>}
		</div>
	);
});
