// The diorama viewer's «Effects» menu (v3.31.71, out of DioramaViewer.tsx), with what it needs to fit a low window and
// the look of the vignette, which is the one FX the screen paints itself.
import { useEffect, useState, type RefObject } from 'react';
import { Ico } from '../../../design-system';
import { useTranslation } from '../../../i18n';
import type { ViewerFxPick } from '../../../utils/viewerFx';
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
const SHORT_WINDOW = 420;
export const useShortWindow = (ref: RefObject<HTMLElement | null>) => {
	const [short, setShort] = useState(false);
	useEffect(() => {
		const el = ref.current;
		if (!el) return;
		const update = () => setShort(el.clientHeight < SHORT_WINDOW);
		update();
		if (typeof ResizeObserver === 'undefined') return;
		const watch = new ResizeObserver(update);
		watch.observe(el);
		return () => watch.disconnect();
	}, [ref]);
	return short;
};

/** `tableShadow`: the shadow on the table (table/useTable.tsx), on the devices that have one; the viewer itself draws none. */
export function FxMenu({ pick, short, onToggle, tableShadow }: { pick: ViewerFxPick; short: boolean; onToggle: (key: keyof ViewerFxPick) => void; tableShadow: { on: boolean; toggle: () => void } | null }) {
	const { t } = useTranslation();
	return (
		<div style={{ position: 'absolute', top: 64, right: 12, pointerEvents: 'auto', display: 'grid', gridTemplateColumns: short ? '1fr 1fr' : '1fr', gap: 8 }}>
			{FX_CHOICES.map(c => (
				<button key={c.key} type="button" aria-pressed={pick[c.key]} onClick={() => onToggle(c.key)} style={{ ...(pick[c.key] ? SOLID : CHIP), justifyContent: 'flex-start' }}>
					<Ico name={c.icon} size={18} />{t(c.label)}
				</button>
			))}
			{tableShadow && (
				<button type="button" aria-pressed={tableShadow.on} onClick={tableShadow.toggle} style={{ ...(tableShadow.on ? SOLID : CHIP), justifyContent: 'flex-start' }}>
					<Ico name="table-shadow" size={18} />{t('viewer.table.shadow')}
				</button>
			)}
		</div>
	);
}
