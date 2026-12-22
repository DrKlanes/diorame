// The diorama viewer's «Effects» menu (v3.31.71, out of DioramaViewer.tsx), with what it needs to fit a low window and
// the look of the vignette, which is the one FX the screen paints itself.
import { useEffect, useState, type RefObject } from 'react';
import { Ico } from '../../../design-system';
import { BLUR, T } from '../../../design-system/tokens';
import { useTranslation } from '../../../i18n';
import type { TablePick } from '../../../utils/tablePick';
import type { ViewerFxPick } from '../../../utils/viewerFx';
import { SpreadPicker } from '../table/SpreadPicker';
import { CHIP, SOLID } from './viewerStyles';

const FX_CHOICES = [
	{ key: 'grunge', icon: 'fx-grunge', label: 'fx.texture.grunge.label' },
	{ key: 'particles', icon: 'fx-particles', label: 'fx.atmosphere.particles.label' },
	{ key: 'wiggle', icon: 'fx-wiggle', label: 'fx.atmosphere.stopMotion.label' },
	{ key: 'vignette', icon: 'fx-vignette', label: 'fx.lens.vignette.label' },
] as const;

// CINEMA's vignette (postProcessing.ts, applyVignette), 15 % stronger here (Moisés, 21 Dec 2026): black, up to CINEMA's
// 0.95 of the amount times that. CINEMA's circle goes by the
// height, which leaves the sides of an upright screen untouched; this one takes the window's shape: an ellipse through
// its corners, clear inside half of the way from the middle to an edge, full just short of the corners.
export const vignetteOf = (amount: number) => `radial-gradient(ellipse farthest-corner, transparent 35%, rgba(0,0,0,${Math.min(1, 0.95 * 1.15 * amount)}) 92%)`;

// A window shorter than this (a phone sideways) has no room for the FX in a column above the bottom controls: two by two.
const SHORT_WINDOW = 500;
/** With the table's rows the menu reaches the bottom controls in any window shorter than this: they wait until it closes (v3.32.4). */
export const LOW_WINDOW = 620;
export const useShortWindow = (ref: RefObject<HTMLElement | null>, limit = SHORT_WINDOW) => {
	const [short, setShort] = useState(false);
	useEffect(() => {
		const el = ref.current;
		if (!el) return;
		const update = () => setShort(el.clientHeight < limit);
		update();
		if (typeof ResizeObserver === 'undefined') return;
		const watch = new ResizeObserver(update);
		watch.observe(el);
		return () => watch.disconnect();
	}, [ref, limit]);
	return short;
};

// What lies under the drawing on a table (table/useTable.tsx); the viewer itself draws neither.
const UNDER_CHOICES = [
	{ key: 'shadow', icon: 'table-shadow', label: 'viewer.table.shadow' },
	{ key: 'marks', icon: 'format-frame', label: 'viewer.table.marks' },
] as const;

type Under = Pick<TablePick, 'shadow' | 'marks' | 'spread'>;
const GLASS = { background: T.viewer.glass, backdropFilter: BLUR.viewer, WebkitBackdropFilter: BLUR.viewer };

/** `table`: null where there is no table to put them on. */
export function FxMenu({ pick, short, onToggle, table }: { pick: ViewerFxPick; short: boolean; onToggle: (key: keyof ViewerFxPick) => void; table: { on: Under; apple: boolean; change: (on: Under) => void } | null }) {
	const { t } = useTranslation();
	return (
		<div style={{ position: 'absolute', top: 64, right: 12, pointerEvents: 'auto', display: 'grid', gridTemplateColumns: short ? '1fr 1fr' : '1fr', gap: 8 }}>
			{FX_CHOICES.map(c => (
				<button key={c.key} type="button" aria-pressed={pick[c.key]} onClick={() => onToggle(c.key)} style={{ ...(pick[c.key] ? SOLID : CHIP), justifyContent: 'flex-start' }}>
					<Ico name={c.icon} size={18} />{t(c.label)}
				</button>
			))}
			{table && UNDER_CHOICES.map(c => (
				<button key={c.key} type="button" aria-pressed={table.on[c.key]} onClick={() => table.change({ ...table.on, [c.key]: !table.on[c.key] })} style={{ ...(table.on[c.key] ? SOLID : CHIP), justifyContent: 'flex-start' }}>
					<Ico name={c.icon} size={18} />{t(table.apple && c.key === 'marks' ? 'viewer.table.fx.marksApple' : c.label)}
				</button>
			))}
			{table && <SpreadPicker spread={table.on.spread} onPick={spread => table.change({ ...table.on, spread })} menu={!short} style={short
				? { gridColumn: '1 / -1', padding: '0 0 0 16px', borderRadius: 999, ...GLASS }
				: { padding: '12px 6px 6px', borderRadius: 28, ...GLASS }} />}
		</div>
	);
}
