import { useTranslation } from '../../../i18n';
import { NEW_INTERFACE } from '../../../utils/newInterface';
import { T, TYPE, RADIUS, BLUR, Z_INDEX, dk } from '../../../design-system/tokens';

// Full-screen hint while a file is dragged over the window. Never intercepts pointer events: the drop is handled on window.
/** The new interface: the veil and the slab of its windows. */
const VEIL = NEW_INTERFACE ? { background: 'var(--nu-veil)' } : null;
const SLAB = NEW_INTERFACE ? { padding: '28px 36px', borderWidth: 1, borderColor: 'var(--nu-ink)', background: 'var(--nu-body)', fontWeight: 600, fontSize: 15 } : null;

export function FileDropOverlay({ open, dark }: { open: boolean; dark: boolean }) {
	const { t } = useTranslation();
	if (!open) return null;
	return (
		<div
			aria-hidden="true"
			style={{
				position: 'fixed', inset: 0, zIndex: Z_INDEX.modal + 10, pointerEvents: 'none',
				display: 'flex', alignItems: 'center', justifyContent: 'center',
				background: dk(dark, 'rgba(248,250,252,0.78)', 'rgba(5,5,5,0.78)'),
				backdropFilter: BLUR.default, WebkitBackdropFilter: BLUR.default, ...VEIL,
			}}
		>
			<div
				style={{
					padding: '48px 64px', borderRadius: RADIUS.modal, border: `2px dashed ${T.purple}`,
					background: T.purple10, color: dk(dark, T.dark, T.textDark),
					fontFamily: TYPE.controlLabel.family, fontWeight: 700, fontSize: 20, textAlign: 'center', ...SLAB,
				}}
			>
				{t('drop.openProject')}
			</div>
		</div>
	);
}
