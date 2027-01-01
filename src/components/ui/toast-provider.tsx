import { Toaster } from 'sonner';
import { useNewInterface } from '../strata/newInterfaceLazy';
import { useStrata } from '../strata/StrataContext';
import { T, dk, SPACE } from '../../design-system/tokens';
import { useTranslation } from '../../i18n';
import { useIsMobile } from '../../hooks/useIsMobile';
import { useIsStandalone } from '../../hooks/useIsStandalone';
import { useIsAnimationBarStacked } from '../../hooks/useTopBarRoom';
import { NEW_INTERFACE } from '../../utils/newInterface';
import { rightPanelInsets } from '../../utils/panelLayout';

/** The new interface has its layers there (strata/newui/layers/): a toast comes out beside them. */
const BESIDE_LAYERS = 118;

export function ToastProvider() {
	const { state } = useStrata();
	const { t } = useTranslation();
	const dark = state.isDarkMode;
	const isStandalone = useIsStandalone();
	/** With the new interface, its pictograms, its box (newui/boxes.css), and one of each kind at a time. A phone does not get it: its screen has only its look (strata/viewer/look.ts). */
	const { New } = useNewInterface(!useIsMobile()), notices = New?.notices;
	// Below the TopBar pills (export, theme), same band as the right-hand panels: a toast never covers them
	const secondRow = useIsAnimationBarStacked() && state.isAnimationMode;
	const top = rightPanelInsets(0, isStandalone, secondRow).top;

	return (
		<>
			{New && <New.oneOfEach />}
			<Toaster
				position="top-right"
				theme={dark ? 'dark' : 'light'}
				closeButton
				icons={notices}
				offset={{ top, right: NEW_INTERFACE && state.mode === 'drawing' ? BESIDE_LAYERS : SPACE.edge }}
				style={{
					// Prevent the toaster's container <section> from blocking pointer events
					// to underlying UI (mode switcher, canvas, etc.). Individual toasts
					// re-enable pointer-events via toastOptions below.
					pointerEvents: 'none',
				}}
				toastOptions={{
					closeButtonAriaLabel: notices && t('toast.close'),
					style: notices ? undefined : {
						background:   dk(dark, T.white, T.panelDarkOpaque) as string,
						color:        dk(dark, T.dark, T.textDark) as string,
						border:       `1px solid ${dk(dark, T.border, T.borderDark)}`,
						borderRadius: '1rem',
						fontSize:     '0.875rem',
						fontFamily:   'Manrope, sans-serif',
						// Re-enable pointer events on individual toasts (for close button, hover)
						pointerEvents: 'auto',
					},
					className: 'toast',
					duration: 2000,
				}}
			/>
		</>
	);
}
