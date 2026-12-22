// What goes to the table, on or off (v3.32.2): over Android's camera, and on the card before it, which is the last chance on
// iPhone and iPad (the camera is Apple's and has none of these).
import type { CSSProperties } from 'react';
import { Ico } from '../../../design-system';
import { useTranslation } from '../../../i18n';
import type { TablePick } from '../../../utils/tablePick';

const CHOICES = [
	{ key: 'grunge', icon: 'fx-grunge', label: 'fx.texture.grunge.label' },
	{ key: 'particles', icon: 'fx-particles', label: 'fx.atmosphere.particles.label' },
	{ key: 'wiggle', icon: 'fx-wiggle', label: 'fx.atmosphere.stopMotion.label' },
	{ key: 'shadow', icon: 'table-shadow', label: 'viewer.table.fx.shadow' },
	{ key: 'marks', icon: 'format-frame', label: 'viewer.table.fx.marks' },
] as const;

/** `control`: the spacing control stands on the table (iPhone and iPad, more than one layer), and goes with the marks. */
export function TableFxButtons({ control = false, pick, onPick, on, off }: { control?: boolean; pick: TablePick; onPick: (pick: TablePick) => void; on: CSSProperties; off: CSSProperties }) {
	const { t } = useTranslation();
	return <>{CHOICES.map(c => (
		<button key={c.key} type="button" aria-pressed={pick[c.key]} onClick={() => onPick({ ...pick, [c.key]: !pick[c.key] })} style={pick[c.key] ? on : off}>
			<Ico name={c.icon} size={18} />{t(control && c.key === 'marks' ? 'viewer.table.fx.marksApple' : c.label)}
		</button>
	))}</>;
}
