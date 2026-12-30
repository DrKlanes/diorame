// The words and controls over Android's camera (WebXR's DOM overlay): the viewer's own, in the viewer's places. On iPhone and
// iPad they are Apple's, and the spacing control stands on the table itself (usdzSpread.ts).
import { forwardRef, useEffect, useRef, useState } from 'react';
import { Ico } from '../../../design-system';
import { T, TYPE } from '../../../design-system/tokens';
import { useTranslation } from '../../../i18n';
import type { TablePick } from '../../../utils/tablePick';
import { CloseButton } from '../viewer/CloseButton';
import { worn } from '../viewer/look';
import { ViewerRange } from '../viewer/ViewerRange';
import { useShortWindow } from '../viewer/viewerFxMenu';
import { CHIP, ROUND, SOLID } from '../viewer/viewerStyles';
import type { ArHint } from './arTable';
import { TableFxButtons } from './TableFxButtons';

const HINTS = { look: 'viewer.table.hint.look', help: 'viewer.table.hint.help', tap: 'viewer.table.hint.tap', plain: 'viewer.table.hint.plain', on: 'viewer.table.hint.on', adrift: 'viewer.table.hint.adrift' } as const;
/** How long the «how to move it» line stays once the drawing is placed. */
const READ_MS = 7000;

type Props = {
	/** More than one layer: they can be spread. */
	layered: boolean;
	/** «Tinta viva» has something to move (inkSplit.ts). */
	walks: boolean;
	shown: boolean; hint: ArHint; bare: boolean; pick: TablePick;
	/** Long side, m; from the front layer to the back one, as a share of it. */
	measures: { size: number; spread: number };
	onPick: (pick: TablePick) => void; onSize: (metres: number) => void; onSpread: (share: number) => void;
	onDrop: () => void; onAgain: () => void; onExit: () => void;
};

export const TableOverlay = forwardRef<HTMLDivElement, Props>(function TableOverlay({ layered, walks, shown, hint, bare, pick, measures, onPick, onSize, onSpread, onDrop, onAgain, onExit }, ref) {
	const { t, language } = useTranslation();
	const [fxOpen, setFxOpen] = useState(false), [more, setMore] = useState(false), [read, setRead] = useState(false);
	const inner = useRef<HTMLDivElement>(null), short = useShortWindow(inner);
	// Said once each time the camera opens, and the menu stays as it was left: a phone gets lost for a moment often.
	const saying = useRef(0);
	useEffect(() => { if (shown && hint === 'on') saying.current ||= window.setTimeout(() => setRead(true), READ_MS); }, [shown, hint]);
	useEffect(() => {
		if (!shown) return;
		setRead(false); setFxOpen(false); setMore(false);
		return () => { window.clearTimeout(saying.current); saying.current = 0; };
	}, [shown]);
	const placed = hint === 'on' || hint === 'adrift', there = hint === 'tap' || hint === 'plain';
	const said = <span role="status" style={{ font: `500 14px/1.4 ${TYPE.manrope}`, color: T.white, textShadow: '0 1px 6px rgba(0,0,0,0.8)', textAlign: 'center', maxWidth: 340 }}>{t(HINTS[hint])}</span>;
	const length = (m: number) => m < 1 ? `${Math.round(m * 100)} cm` : `${m.toLocaleString(language, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} m`;
	const slider = (label: string, name: string, value: number, min: number, max: number, step: number, said: string, onChange: (v: number) => void) => (
		<label style={{ ...CHIP, flex: 1, minWidth: 0, cursor: 'default' }}>
			<span aria-hidden>{name}</span>
			<ViewerRange label={label} said={said} min={min} max={max} step={step} value={value} onChange={onChange} />
			<span style={{ minWidth: 52, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{said}</span>
		</label>
	);
	const dress = worn();
	return (
		<div ref={ref} data-table-overlay="" style={{ position: 'fixed', inset: 0, zIndex: 3, display: shown ? 'block' : 'none', touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none' }}>
			{dress && <dress.CameraControls inner={inner} short={short} bare={bare} hint={read && hint === 'on' ? null : t(HINTS[hint])} adrift={hint === 'adrift'} placed={placed} there={there}
				size={{ said: length(measures.size), value: measures.size, onChange: onSize }} spread={layered ? { said: length(measures.spread * measures.size), value: measures.spread, onChange: onSpread } : null}
				more={more} onMore={() => setMore(m => !m)} fxOpen={fxOpen} onFxOpen={() => setFxOpen(o => !o)} walks={walks} pick={pick} onPick={onPick} onDrop={onDrop} onAgain={onAgain} onExit={onExit} />}
			{!dress && <div ref={inner} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }} />}
			{!dress && !bare && <>
				<div style={{ position: 'absolute', top: 'max(12px, env(safe-area-inset-top))', left: 12, right: 12, display: 'flex', justifyContent: 'space-between', pointerEvents: 'none' }}>
					<CloseButton onClick={onExit} style={{ pointerEvents: 'auto' }} />
					<button type="button" aria-expanded={fxOpen} aria-label={t('viewer.fx')} title={t('viewer.fx')} onClick={() => setFxOpen(o => !o)} style={{ ...ROUND, pointerEvents: 'auto' }}><Ico name="sparkles" size={20} /></button>
				</div>
				<div style={{ position: 'absolute', left: 12, right: 12, bottom: 'max(16px, env(safe-area-inset-bottom))', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, pointerEvents: 'none' }}>
					{!(read && hint === 'on') && !(short && fxOpen) && said}
					{placed && <div style={{ width: '100%', maxWidth: 420, display: 'grid', gap: 10, pointerEvents: 'auto' }}>
						{more && layered && <div style={{ display: 'flex' }}>{slider(t('viewer.table.spread'), t('viewer.table.spread.brief'), Math.min(2, measures.spread), 0, 2, 0.01, length(measures.spread * measures.size), onSpread)}</div>}
						<div style={{ display: 'flex', gap: 8 }}>
							{slider(t('viewer.table.size'), t('viewer.table.size'), Math.min(2, measures.size), 0.1, 2, 0.01, length(measures.size), onSize)}
							{layered && <button type="button" aria-expanded={more} aria-label={t('viewer.table.spread')} title={t('viewer.table.spread')} onClick={() => setMore(m => !m)} style={more ? { ...SOLID, width: 44, padding: 0 } : ROUND}><Ico name="layers" size={20} /></button>}
						</div>
					</div>}
					{there && <button type="button" onClick={onDrop} style={{ ...SOLID, pointerEvents: 'auto' }}><Ico name="table" size={18} />{t('viewer.table.drop')}</button>}
					{placed && <button type="button" onClick={onAgain} style={{ ...CHIP, pointerEvents: 'auto' }}><Ico name="target" size={18} />{t('viewer.table.again')}</button>}
				</div>
				{/* After the controls below: in a low window it is over them */}
				{fxOpen && <div style={{ position: 'absolute', top: 'calc(max(12px, env(safe-area-inset-top)) + 52px)', right: 12, display: 'grid', gridTemplateColumns: short ? '1fr 1fr' : '1fr', gap: 8 }}>
					<TableFxButtons walks={walks} pick={pick} onPick={onPick} on={{ ...SOLID, justifyContent: 'flex-start' }} off={{ ...CHIP, justifyContent: 'flex-start' }} />
				</div>}
			</>}
			{/* The phone got lost with the controls put away: said all the same */}
			{!dress && bare && hint === 'adrift' && <div style={{ position: 'absolute', left: 12, right: 12, bottom: 'max(16px, env(safe-area-inset-bottom))', display: 'flex', justifyContent: 'center' }}>{said}</div>}
		</div>
	);
});
