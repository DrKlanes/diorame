import { useStrata } from '../StrataContext';
import { DiActionButton } from '../../../design-system';
import { useTranslation } from '../../../i18n';
import { toggleEspacio, useEspacioOpen } from '../../../hooks/useEspacioOpen';
import { isAnimationFlat } from '../../../utils/layerDepth';
import { isFlatView } from '../../../utils/flatView';
import { lazyPanel } from '../lazyPanel';
import { OffReason } from '../OffReason';

// «Espacio»: the window that shows the layers standing in depth, from one fixed angle, and lets each one be dragged
// to its place. One window, open or closed for both modes (useEspacioOpen), in the place of each:
// - DRAW: it IS the layer panel unfolded. The arrow of the layer pill opens it, docked to the pill's left; the pill
//   stays, and its buttons act on the layer chosen in the window.
// - CINEMA: above the view pill (bottom left), which holds its button.
// In animation mode the layers are frames, and each mode has its own say over them: in DRAW they are put in time (the
// layer panel unfolds into its list, layers/FrameList.tsx), in CINEMA in depth, here. Played flat there is no depth to
// put them in: no window, and the button says why.

const EspacioWindow = lazyPanel(() => import('./EspacioWindow').then(m => m.EspacioWindow));

/** CINEMA's button for the window, in the view pill. In DRAW the arrow of the layer pill opens it. */
export function EspacioButton({ dark }: { dark: boolean }) {
	const { state } = useStrata();
	const { t } = useTranslation();
	const open = useEspacioOpen();
	const isFlat = isAnimationFlat(state);
	const name = t('espacio.open');
	return (
		<OffReason name={name} reason={isFlat ? t(isFlatView(state) ? 'topbar.anim.flatView' : 'espacio.off.flatAnim') : null} side="top">
			<DiActionButton
				name="espacio"
				onClick={toggleEspacio}
				dark={dark}
				disabled={isFlat}
				active={open && !isFlat}
				tooltip={isFlat ? undefined : name}
				ariaLabel={name}
			/>
		</OffReason>
	);
}

/** `isNew`: with the new interface, in CINEMA it goes beside its view column. */
export function EspacioPanel({ isNew = false }: { isNew?: boolean }) {
	const { state } = useStrata();
	const open = useEspacioOpen();
	if (!open || (state.mode === 'drawing' ? state.isAnimationMode : isAnimationFlat(state))) return null;
	return <EspacioWindow isNew={isNew} />;
}
