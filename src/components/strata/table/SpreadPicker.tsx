// How far apart the layers stand when the drawing lands on the table (v3.32.4): the pill that stands there on iPhone and iPad
// (usdzSpread.ts), chosen before the camera. In the viewer's «Effects» and on the card that opens it.
import type { CSSProperties } from 'react';
import { Ico } from '../../../design-system';
import { T, TYPE } from '../../../design-system/tokens';
import { useTranslation } from '../../../i18n';
import { SPREADS } from '../../../utils/tablePick';

const NAMES = ['viewer.table.spread.tight', 'viewer.table.spread.usual', 'viewer.table.spread.wide', 'viewer.table.spread.widest'] as const;
const CELL: CSSProperties = {
	display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flex: 1, minWidth: 0, height: 44, padding: 0, border: 0,
	borderRadius: 999, color: T.white, background: 'transparent', cursor: 'pointer',
};

/** `menu`: under a column of chips, the words over the pill; if not, beside it. `style`: what holds it. */
export function SpreadPicker({ spread, onPick, menu = false, style }: { spread: number; onPick: (spread: number) => void; menu?: boolean; style?: CSSProperties }) {
	const { t } = useTranslation();
	return (
		<div role="group" aria-label={t('viewer.table.spread')} style={{ display: 'flex', ...(menu ? { flexDirection: 'column', gap: 8 } : { alignItems: 'center', gap: 12 }), color: T.white, font: `600 13px ${TYPE.manrope}`, ...style }}>
			<span style={menu ? { padding: '0 10px' } : undefined}>{t(menu ? 'viewer.table.spread.menu' : 'viewer.table.spread.brief')}</span>
			<div style={{ display: 'flex', flex: menu ? undefined : 1, borderRadius: 999, background: T.viewer.raised }}>
				{SPREADS.map((_, i) => (
					<button key={i} type="button" aria-pressed={spread === i} aria-label={t(NAMES[i])} title={t(NAMES[i])} onClick={() => onPick(i)} style={spread === i ? { ...CELL, color: T.viewer.ink, background: T.white } : CELL}>
						<Ico name={`spread-${i}`} size={24} />
					</button>
				))}
			</div>
		</div>
	);
}
