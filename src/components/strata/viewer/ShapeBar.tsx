// The window the drawing is looked at through (v3.31.43; out of DioramaViewer.tsx in v3.31.60): the screen itself, or the
// shape of a device, to see from a computer what a phone or a tablet crops. Offered with the editor's own drawing (the
// «Diorama» button): whoever opens a link looks at it on the screen they have.
import { Ico } from '../../../design-system';
import { BLUR, RADIUS, T } from '../../../design-system/tokens';
import { useTranslation } from '../../../i18n';

// `ratio`: width ÷ height.
const SHAPES = [
	{ key: 'phone', icon: 'phone', ratio: 9 / 19.5, label: 'viewer.shape.phone' },
	{ key: 'phoneWide', icon: 'phone-wide', ratio: 19.5 / 9, label: 'viewer.shape.phoneWide' },
	{ key: 'tablet', icon: 'tablet-wide', ratio: 4 / 3, label: 'viewer.shape.tablet' },
	{ key: 'full', icon: 'monitor', ratio: null, label: 'viewer.shape.full' },
] as const;
export type ShapeKey = typeof SHAPES[number]['key'];
export const ratioOf = (shape: ShapeKey): number | null => SHAPES.find(s => s.key === shape)!.ratio;
// The window is sized in container units: a browser without them (Safari before 16) looks through the whole screen.
export const CAN_SHAPE = typeof CSS !== 'undefined' && CSS.supports('width', '1cqw');

const SIDE = 40, GAP = 4;
/** How tall the bar is: what sits over it (the viewer's «Enviar al móvil») starts above this. */
export const SHAPE_BAR_HEIGHT = SHAPES.length * SIDE + (SHAPES.length - 1) * GAP + 2 * GAP;

const BAR: React.CSSProperties = {
	position: 'absolute', display: 'flex', flexDirection: 'column', gap: GAP, padding: GAP, borderRadius: RADIUS.pill,
	background: T.viewer.glass, backdropFilter: BLUR.viewer, WebkitBackdropFilter: BLUR.viewer,
};
const BUTTON: React.CSSProperties = {
	display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: SIDE, height: SIDE, padding: 0, border: 0,
	borderRadius: 999, color: T.white, background: 'transparent', cursor: 'pointer',
};

export function ShapeBar({ shape, onPick, left, bottom }: { shape: ShapeKey; onPick: (key: ShapeKey) => void; left: string; bottom: string }) {
	const { t } = useTranslation();
	return (
		<div role="group" aria-label={t('viewer.shape')} style={{ ...BAR, left, bottom }}>
			{SHAPES.map(s => (
				<button key={s.key} type="button" aria-pressed={shape === s.key} aria-label={t(s.label)} title={t(s.label)} onClick={() => onPick(s.key)} style={shape === s.key ? { ...BUTTON, color: T.viewer.ink, background: T.white } : BUTTON}>
					<Ico name={s.icon} size={20} />
				</button>
			))}
		</div>
	);
}
