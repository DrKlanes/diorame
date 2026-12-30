// CINEMA's view column, at the bottom left as in DRAW: centre, format, the colour of the paper, every effect at once, «Espacio» and how far apart the layers are.
import { useRef } from 'react';
import { useCinemaHint } from '../../../../hooks/useCinemaHint';
import { toggleEspacio, useEspacioOpen } from '../../../../hooks/useEspacioOpen';
import { useTranslation } from '../../../../i18n';
import { isFlatView } from '../../../../utils/flatView';
import { localizeShortcut } from '../../../../utils/keyboardShortcuts';
import { isAnimationFlat } from '../../../../utils/layerDepth';
import { useStrata } from '../../StrataContext';
import { useFormatSheet } from '../bar/useFormatSheet';
import { usePaper } from '../bar/usePaper';
import { usePiece, type Key } from '../bar/usePiece';
import { dial, DIAL, dragOf } from '../gesture';
import { Glyph, Icon } from '../glyphs';
import { tipBeside } from '../tip';
import { Level } from './Level';
import { useCameraDials } from './useCameraDials';

export function CinemaViewBar({ dark }: { dark: boolean }) {
	const { state, dispatch } = useStrata();
	const { t } = useTranslation();
	const root = useRef<HTMLDivElement>(null), format = useFormatSheet(root, dark), paper = usePaper(), { spacing } = useCameraDials();
	const isEspacioOpen = useEspacioOpen(), isDepthless = isAnimationFlat(state), isFlat = isFlatView(state);
	const hint = useCinemaHint(state.cinematicType);
	const isTour = state.cinematicType === 'storytelling';

	const say = (key: string, text: string, ms: number) => tipBeside('right', root.current!.querySelector(`[data-key=${key}]`)!.getBoundingClientRect(), { text }, ms);
	const said = useRef('');
	said.current = spacing.said;
	const tell = (ms: number) => requestAnimationFrame(() => say('spacing', said.current, ms));
	const isCentreOff = !isFlat && (isTour || state.pointOfInterest === null);
	const keys: Record<string, Key> = {
		// The flat view has no camera to aim: its framing is DRAW's pan and zoom.
		centre: isFlat
			? { tip: { text: t(state.format ? 'viewport.resetViewFormat' : 'viewport.resetView'), shortcut: localizeShortcut('Space', t) }, act: () => dispatch({ type: 'RESET_DRAWING_VIEW' }) }
			: { tip: { text: t('viewport.cinema.centre') }, act: () => { if (!isCentreOff) dispatch({ type: 'CLEAR_POINT_OF_INTEREST' }); else if (isTour) say('centre', t(hint), DIAL.noticeMs); } },
		effects: { tip: { text: t('fx.panel.toggleAll') }, act: () => dispatch({ type: 'TOGGLE_FX_MASTER' }) },
		espacio: { tip: { text: t('espacio.open') }, act: isDepthless ? () => say('espacio', t(isFlat ? 'topbar.anim.flatView' : 'espacio.off.flatAnim'), DIAL.noticeMs) : toggleEspacio },
		spacing: { tip: { text: spacing.name }, dial: spacing.off ? undefined : dial(() => tell(DIAL.sayMs), dragOf(spacing.drag, () => tell(0), () => tell(DIAL.sayMs))) },
		paper: paper.key,
		...format.keys,
	};
	usePiece(root, 'right', keys);

	return (
		<>
			<div ref={root} className="nu-piece nu-look nu-cinema-look" data-open={format.isOpen || undefined}>
				<div className="nu-plate" />
				<div className="nu-keys-row" data-part>
					<button type="button" className="nu-key" data-key="centre" aria-label={keys.centre.tip.text} aria-disabled={isCentreOff}><Icon name="recentre" /></button>
					{format.button}
					{paper.button}
					<button type="button" className="nu-key" data-key="effects" aria-label={keys.effects.tip.text} aria-pressed={Object.values(state.postProcessingEnabled).some(Boolean)}><i /><Icon name="EFFECTS" /></button>
					<button type="button" className="nu-key" data-key="espacio" aria-label={keys.espacio.tip.text} aria-disabled={isDepthless} aria-expanded={isEspacioOpen && !isDepthless}><i /><Icon name="layers" /></button>
					<input type="range" className="nu-keys" min={0} max={2} step={.05} value={spacing.slider.value} disabled={spacing.off} aria-label={spacing.name} aria-valuetext={spacing.said} onChange={e => spacing.slider.set(Number(e.target.value))} />
					<span className="nu-key" data-key="spacing" aria-hidden="true" data-off={spacing.off || undefined}>
						<svg className="nu-icon" width={34} height={34} viewBox="-17 -17 34 34"><Level r={13.5} share={spacing.share} mark={2.4} /><g className="nu-small" transform="translate(-8 -8) scale(.667)"><Glyph name="SPACING" /></g></svg>
					</span>
				</div>
				{format.sheet}
			</div>
			{format.editor}
		</>
	);
}
