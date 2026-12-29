import { useStrata } from '../StrataContext';
import { useTheme } from '../../../design-system/useTheme';
import { useTranslation } from '../../../i18n';
import { useCinemaHint } from '../../../hooks/useCinemaHint';
import { FormatPill } from './FormatPill';
import { ResetViewPill } from './ResetViewPill';
import { EspacioButton } from '../espacio/EspacioPanel';
import { DiPill, DiActionButton } from '../../../design-system';
import { EnhancedTooltip } from '../../ui/enhanced-tooltip';

/**
 * POIPill: CINEMA's view pill, bottom left, the sister of DRAW's ViewPills (ControlsV2 places both): Formato,
 * «Centrar vista» and «Espacio», in DRAW's order where they coincide. No composition guide in CINEMA.
 *
 * «Centrar vista»: in the 3D presets it takes away the point of interest (the camera goes back to the centre), and it
 * is off while there is none; in the flat view it is DRAW's own (ResetViewPill). The point is set by a drag on the
 * canvas in the presets and by a double tap in Órbita, where a drag turns the camera. Neither gesture is in the pill:
 * it is said in the button's help and, the first times, in a toast. The presets drag and pinch as the flat view does,
 * so they say it with the same words.
 *
 * Copy says "frame"/"framing", never "focus": that word is DoF's (`postProcessing.focusDist`/`focusTargetLayer`,
 * a Z-depth blur control). The POI is a camera X/Y position, a different axis entirely.
 *
 * OFF IN STORYTELLING, derived from `state.cinematicType`: that preset drives the camera along its own waypoint tour
 * and never reads the POI (`cinematicCamera.ts`), so there is nothing to centre; its toast says why.
 */
export function POIPill() {
	const { state, dispatch } = useStrata();
	const { dark } = useTheme();
	const { t } = useTranslation();
	const isPoiSet = state.pointOfInterest !== null;
	const isStorytelling = state.cinematicType === 'storytelling';
	// The flat front view has no camera to aim: its framing is DRAW's pan and zoom.
	const isFlat = state.cinematicType === 'flat';

	const hint = useCinemaHint(state.cinematicType);

	return (
		<DiPill dark={dark} padding="5px">
			<FormatPill />
			{isFlat ? <ResetViewPill /> : (
				// The help is on a wrapper: a button that is off takes no pointer, and this is when its help is needed.
				<EnhancedTooltip content={isStorytelling ? `${t('viewport.cinema.centre')}\n${t(hint)}` : t('viewport.cinema.centre')} side="top">
					<span style={{ display: 'flex' }}>
						<DiActionButton
							name="target"
							onClick={() => dispatch({ type: 'CLEAR_POINT_OF_INTEREST' })}
							dark={dark}
							disabled={!isPoiSet || isStorytelling}
							ariaLabel={t('viewport.cinema.centre')}
						/>
					</span>
				</EnhancedTooltip>
			)}
			<EspacioButton dark={dark} />
		</DiPill>
	);
}
