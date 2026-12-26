// The diorama viewer's «Effects» menu, with what it needs to fit a low window and
// the look of the vignette, which is the one FX the screen paints itself.
import { useEffect, useState, type CSSProperties, type RefObject } from 'react';
import { Ico } from '../../../design-system';
import { BLUR, T, TYPE } from '../../../design-system/tokens';
import { useTranslation } from '../../../i18n';
import type { UnderPick } from '../../../utils/tablePick';
import type { ViewerFxPick } from '../../../utils/viewerFx';
import { SpreadPicker } from '../table/SpreadPicker';
import { CHIP, RAISED, SOLID } from './viewerStyles';

const FX_CHOICES = [
	{ key: 'grunge', icon: 'fx-grunge', label: 'fx.texture.grunge.label' },
	{ key: 'particles', icon: 'fx-particles', label: 'fx.atmosphere.particles.label' },
	{ key: 'wiggle', icon: 'fx-wiggle', label: 'fx.atmosphere.stopMotion.label' },
	{ key: 'ink', icon: 'fx-living-ink', label: 'fx.atmosphere.livingInk.label' },
	{ key: 'vignette', icon: 'fx-vignette', label: 'fx.lens.vignette.label' },
] as const;

// CINEMA's vignette (postProcessing.ts, applyVignette), 15 % stronger here (Moisés, 21 Dec 2026): black, up to CINEMA's
// 0.95 of the amount times that. CINEMA's circle goes by the
// height, which leaves the sides of an upright screen untouched; this one takes the window's shape: an ellipse through
// its corners, clear inside half of the way from the middle to an edge, full just short of the corners.
export const vignetteOf = (amount: number) => `radial-gradient(ellipse farthest-corner, transparent 35%, rgba(0,0,0,${Math.min(1, 0.95 * 1.15 * amount)}) 92%)`;

// A window shorter than this (a phone sideways) has no room for the FX in a column above the bottom controls: two by two.
const SHORT_WINDOW = 500;
/** With the table's rows the menu reaches the bottom controls in any window shorter than this: they wait until it closes. */
export const LOW_WINDOW = 630;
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
	{ key: 'shadow', icon: 'table-shadow', label: 'viewer.table.fx.shadow' },
	{ key: 'marks', icon: 'format-frame', label: 'viewer.table.fx.marks' },
] as const;

// They have a box of their own with its name: what is in it is seen only on the table. «Tinta viva» is too, but it is an
// effect of the drawing and goes with the others (Moisés, 26 Dec 2026).
const UNDER_BOX: CSSProperties = { gridColumn: '1 / -1', display: 'grid', color: T.white, background: T.viewer.glass, backdropFilter: BLUR.viewer, WebkitBackdropFilter: BLUR.viewer };

// A phone sideways with the browser's bars on: what does not fit is scrolled to.
const LOW_BOX: CSSProperties = { gap: 4, maxHeight: 'calc(100% - 68px)', overflowY: 'auto', scrollbarWidth: 'none', borderRadius: 22 };

/** `table`: null where there is no table to put them on. `walks`: the drawing has ink that would walk on it. */
export function FxMenu({ pick, short, onToggle, table }: { pick: ViewerFxPick; short: boolean; onToggle: (key: keyof ViewerFxPick) => void; table: { on: UnderPick; apple: boolean; layered: boolean; walks: boolean; change: (on: UnderPick) => void } | null }) {
	const { t } = useTranslation();
	return (
		<div style={{ position: 'absolute', top: 64, right: 12, pointerEvents: 'auto', display: 'grid', gridTemplateColumns: short ? '1fr 1fr' : '1fr', gap: 8, ...(short && LOW_BOX) }}>
			{FX_CHOICES.filter(c => c.key !== 'ink' || table?.walks).map(c => (
				<button key={c.key} type="button" aria-pressed={pick[c.key]} onClick={() => onToggle(c.key)} style={{ ...(pick[c.key] ? SOLID : CHIP), justifyContent: 'flex-start' }}>
					<Ico name={c.icon} size={18} />{t(c.label)}
				</button>
			))}
			{table && (
				<div role="group" aria-label={t('viewer.table.brief')} style={{ ...UNDER_BOX, gridTemplateColumns: short ? '1fr 1fr' : '1fr', gap: short ? 4 : 6, padding: short ? 4 : 6, borderRadius: 28, minWidth: table.layered ? 4 * 44 + 12 : undefined }}>
					<span aria-hidden style={{ gridColumn: '1 / -1', font: `600 13px/16px ${TYPE.manrope}`, padding: short ? '0 12px' : '4px 10px 0' }}>{t('viewer.table.brief')}</span>
					{UNDER_CHOICES.map(c => (
						<button key={c.key} type="button" aria-pressed={table.on[c.key]} onClick={() => table.change({ ...table.on, [c.key]: !table.on[c.key] })} style={{ ...(table.on[c.key] ? SOLID : RAISED), justifyContent: 'flex-start' }}>
							<Ico name={c.icon} size={18} />{t(table.apple && table.layered && c.key === 'marks' ? 'viewer.table.fx.marksApple' : c.label)}
						</button>
					))}
					{table.layered && <div style={{ gridColumn: '1 / -1', padding: short ? '0 0 0 12px' : undefined }}><SpreadPicker spread={table.on.spread} onPick={spread => table.change({ ...table.on, spread })} menu={!short} /></div>}
				</div>
			)}
		</div>
	);
}
